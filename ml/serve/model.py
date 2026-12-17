"""Hugging Face base model + Adaption LoRA adapter for label scoring. Imported only when serving (needs torch).

The prompt is encoded once; each label is then scored from a copy of the cached state, so scoring N labels costs
about one forward pass over the prompt plus N short continuations.
"""
import copy
from pathlib import Path

import torch
from peft import LoraConfig, get_peft_model, set_peft_model_state_dict
from safetensors.torch import load_file
from transformers import AutoModelForCausalLM, AutoTokenizer

# AutoScientist trains on the multimodal Qwen3.5 class (text layers under model.language_model.*); we serve the
# text-only class (model.*). Same weights, different names, so adapter keys are renamed on load.
_MULTIMODAL_PREFIX = "base_model.model.model.language_model."
_TEXT_PREFIX = "base_model.model.model."


def load_adapter(base, adapter: Path):
    """Attach the LoRA adapter and fail loudly unless every adapter tensor lands on a model weight."""
    model = get_peft_model(base, LoraConfig.from_pretrained(str(adapter)))
    weights = load_file(str(adapter / "adapter_model.safetensors"))
    renamed = {key.replace(_MULTIMODAL_PREFIX, _TEXT_PREFIX, 1): value for key, value in weights.items()}
    result = set_peft_model_state_dict(model, renamed)
    expected = {key for key in model.state_dict() if "lora_" in key}
    missing = sorted(key for key in result.missing_keys if "lora_" in key)
    if result.unexpected_keys or missing or len(weights) != len(expected):
        raise RuntimeError(f"adapter did not load cleanly: {len(weights)} tensors for {len(expected)} LoRA weights, "
                           f"missing={missing[:3]} unexpected={list(result.unexpected_keys)[:3]}")
    return model


class LoraLabelScorer:
    def __init__(self, base_model: str, adapter_dir: str, device: str, dtype: str) -> None:
        adapter = Path(adapter_dir)
        if not (adapter / "adapter_config.json").is_file():
            raise RuntimeError(f"RISK_ADAPTER_DIR has no adapter_config.json: {adapter}")
        tokenizer_source = adapter if (adapter / "tokenizer_config.json").is_file() else base_model
        base = AutoModelForCausalLM.from_pretrained(base_model, dtype=getattr(torch, dtype))
        model = load_adapter(base, adapter)
        self._init(AutoTokenizer.from_pretrained(tokenizer_source), model, device,
                   f"{base_model}+{adapter.parent.name}")

    @classmethod
    def from_parts(cls, tokenizer, model, device: str, model_id: str) -> "LoraLabelScorer":
        scorer = cls.__new__(cls)
        scorer._init(tokenizer, model, device, model_id)
        return scorer

    def _init(self, tokenizer, model, device: str, model_id: str) -> None:
        self.tokenizer = tokenizer
        self.device = torch.device(device)
        self.model = model.to(self.device).eval()
        self.model_id = model_id

    def prefix_ids(self, prompt: str) -> list[int]:
        messages = [{"role": "user", "content": prompt}]
        if self.tokenizer.chat_template:
            text = self.tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True,
                                                      enable_thinking=False)
            return self.tokenizer(text, add_special_tokens=False)["input_ids"]
        return self.tokenizer(prompt)["input_ids"]

    @torch.inference_mode()
    def label_logprobs(self, prompt: str, labels: tuple[str, ...]) -> dict[str, float]:
        prefix = torch.tensor([self.prefix_ids(prompt)], device=self.device)
        out = self.model(input_ids=prefix, use_cache=True)
        first = torch.log_softmax(out.logits[0, -1].float(), dim=-1)
        scores: dict[str, float] = {}
        for label in labels:
            ids = self.tokenizer(label, add_special_tokens=False)["input_ids"]
            total = first[ids[0]].item()
            if len(ids) > 1:
                cont = self.model(input_ids=torch.tensor([ids[:-1]], device=self.device),
                                  past_key_values=copy.deepcopy(out.past_key_values), use_cache=True)
                steps = torch.log_softmax(cont.logits[0].float(), dim=-1)
                total += sum(steps[i, tok].item() for i, tok in enumerate(ids[1:]))
            scores[label] = total
        return scores
