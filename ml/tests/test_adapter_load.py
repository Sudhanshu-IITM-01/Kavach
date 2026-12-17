"""load_adapter: AutoScientist adapters name text layers model.language_model.*; serving loads the text-only class.
Needs the serve group (torch, transformers, peft): uv run --group serve pytest"""
import json

import pytest

torch = pytest.importorskip("torch")
peft = pytest.importorskip("peft")
transformers = pytest.importorskip("transformers")
from safetensors.torch import save_file  # noqa: E402

from serve.model import load_adapter  # noqa: E402

TARGETS = ["q_proj", "v_proj", "down_proj"]


def tiny_base():
    torch.manual_seed(0)
    config = transformers.LlamaConfig(vocab_size=32, hidden_size=16, intermediate_size=32, num_hidden_layers=2,
                                      num_attention_heads=2, num_key_value_heads=2)
    return transformers.LlamaForCausalLM(config)


def write_adapter(directory, drop: int = 0, extra: bool = False) -> dict:
    """Save a trained-looking adapter whose keys use the multimodal prefix, like Adaption's checkpoints."""
    model = peft.get_peft_model(tiny_base(), peft.LoraConfig(r=2, lora_alpha=4, target_modules=TARGETS))
    for name, param in model.named_parameters():
        if "lora_" in name:
            torch.nn.init.normal_(param)
    state = peft.get_peft_model_state_dict(model)
    renamed = {k.replace("base_model.model.model.", "base_model.model.model.language_model.", 1): v.contiguous()
               for k, v in state.items()}
    for key in sorted(renamed)[:drop]:
        del renamed[key]
    if extra:
        renamed["base_model.model.model.language_model.layers.0.mlp.unknown_proj.lora_A.weight"] = torch.zeros(2, 16)
    directory.mkdir()
    save_file(renamed, str(directory / "adapter_model.safetensors"))
    config = peft.LoraConfig(r=2, lora_alpha=4, target_modules=TARGETS).to_dict()
    config["target_modules"] = TARGETS
    (directory / "adapter_config.json").write_text(json.dumps(config, default=str))
    return {k.replace("language_model.", "", 1): v for k, v in renamed.items()}


def test_multimodal_keys_load_onto_text_model(tmp_path):
    saved = write_adapter(tmp_path / "adapter")
    model = load_adapter(tiny_base(), tmp_path / "adapter")
    loaded = peft.get_peft_model_state_dict(model)
    assert set(loaded) == set(saved)
    assert all(torch.equal(loaded[key], saved[key]) for key in saved)


def test_missing_adapter_tensor_fails_loudly(tmp_path):
    write_adapter(tmp_path / "adapter", drop=1)
    with pytest.raises(RuntimeError, match="adapter did not load cleanly"):
        load_adapter(tiny_base(), tmp_path / "adapter")


def test_unknown_adapter_tensor_fails_loudly(tmp_path):
    write_adapter(tmp_path / "adapter", extra=True)
    with pytest.raises(RuntimeError, match="adapter did not load cleanly"):
        load_adapter(tiny_base(), tmp_path / "adapter")
