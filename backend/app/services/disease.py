"""Disease scan analysis.

No trained model is bundled with AgroSmart AI. The adapter interface below is
the integration point for a future trained model; the default adapter is
honest about uncertainty instead of inventing a diagnosis.
"""
from abc import ABC, abstractmethod

from app.core.config import settings

BASE_GUIDANCE = (
    "We could not reliably identify a disease from this photo because no "
    "trained diagnostic model is connected yet. Please consult an agricultural "
    "expert or your local agriculture extension office before applying any "
    "spray or treatment. For a clearer assessment, take a close-up photo of "
    "the affected leaf in daylight, keep it in focus, include both healthy "
    "and affected parts, and note when the symptoms first appeared."
)


class DiseaseModelAdapter(ABC):
    @abstractmethod
    def analyze(self, image_path: str, crop_name: str | None) -> dict:
        """Return {status, possible_disease, confidence, guidance}."""


class DefaultUncertainAdapter(DiseaseModelAdapter):
    def analyze(self, image_path: str, crop_name: str | None) -> dict:
        guidance = BASE_GUIDANCE
        if crop_name:
            guidance = f"For your {crop_name} crop: " + guidance
        return {
            "status": "uncertain",
            "possible_disease": None,
            "confidence": None,
            "guidance": guidance,
        }


def get_disease_adapter() -> DiseaseModelAdapter:
    # DISEASE_MODEL_PATH is reserved for a future trained model. Until an
    # adapter for it is implemented, results stay honestly "uncertain".
    if settings.disease_model_path:
        return _ConfiguredButNotImplementedAdapter()
    return DefaultUncertainAdapter()


class _ConfiguredButNotImplementedAdapter(DefaultUncertainAdapter):
    def analyze(self, image_path: str, crop_name: str | None) -> dict:
        result = super().analyze(image_path, crop_name)
        result["guidance"] += (
            " Note: a disease model path is configured on the server, but the "
            "model adapter is not implemented yet, so no automated diagnosis "
            "was performed."
        )
        return result
