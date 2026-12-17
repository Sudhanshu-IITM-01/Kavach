"""Label scoring: turn per-label log-likelihoods into a probability distribution over the allowed labels."""
import math
from typing import Protocol


class LabelScorer(Protocol):
    model_id: str

    def label_logprobs(self, prompt: str, labels: tuple[str, ...]) -> dict[str, float]:
        """Total log-probability of each label as the model's answer to the prompt."""
        ...


def softmax(logprobs: dict[str, float]) -> dict[str, float]:
    top = max(logprobs.values())
    weights = {label: math.exp(value - top) for label, value in logprobs.items()}
    total = sum(weights.values())
    return {label: weight / total for label, weight in weights.items()}
