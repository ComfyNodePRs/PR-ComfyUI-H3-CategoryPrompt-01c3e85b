"""ComfyUI nodes: H3 category brief composer and editable system prompt."""

from __future__ import annotations

import hashlib
from typing import Any

try:
    from .h3_system_prompt import H3_NINFER_SYSTEM_PROMPT
except ImportError:
    from h3_system_prompt import H3_NINFER_SYSTEM_PROMPT

MODES = ["T2VA", "I2VA", "FL2VA", "L2VA", "Ref2VA"]

# Widget name, heading in the assembled user prompt.
CATEGORIES: tuple[tuple[str, str], ...] = (
    ("style", "Style"),
    ("composition", "Composition"),
    ("subjects", "Subjects"),
    ("environment", "Environment"),
    ("actions", "Actions"),
    ("camera", "Camera"),
    ("shots", "Shots"),
    ("diegetic_sound", "Diegetic sound"),
    ("dialogue", "Dialogue"),
    ("on_screen_text", "On-screen text"),
    ("references", "References"),
    ("ending_state", "Ending state"),
)

CATEGORY_NAMES = [name for name, _ in CATEGORIES]


def assemble_user_prompt(
    mode: str,
    duration_s: float,
    fields: dict[str, str],
) -> str:
    lines = [
        "H3 category brief",
        f"Mode: {mode}",
        f"Duration: {float(duration_s):.2f}s",
        "",
    ]
    for name, heading in CATEGORIES:
        text = (fields.get(name) or "").strip()
        if not text:
            continue
        lines.append(f"{heading}:")
        lines.append(text)
        lines.append("")
    return "\n".join(lines).rstrip() + "\n"


class H3CategoryPrompt:
    """DOM-backed category form; outputs user + system strings for Amp NInfer."""

    @classmethod
    def INPUT_TYPES(cls) -> dict[str, Any]:
        category_inputs: dict[str, Any] = {}
        for name, heading in CATEGORIES:
            category_inputs[name] = (
                "STRING",
                {
                    "multiline": True,
                    "default": "",
                    "tooltip": heading,
                },
            )
        return {
            "required": {
                "mode": (MODES, {"default": "T2VA"}),
                "duration_s": (
                    "FLOAT",
                    {
                        "default": 8.0,
                        "min": 4.0,
                        "max": 15.0,
                        "step": 0.5,
                        "tooltip": "Target clip length in seconds.",
                    },
                ),
                "font_size": (
                    "INT",
                    {
                        "default": 13,
                        "min": 10,
                        "max": 22,
                        "step": 1,
                        "tooltip": "Font size of the category text fields.",
                    },
                ),
                **category_inputs,
            }
        }

    RETURN_TYPES = ("STRING", "STRING")
    RETURN_NAMES = ("user_prompt", "system_prompt")
    FUNCTION = "build"
    CATEGORY = "h3/prompt"
    OUTPUT_NODE = False

    @classmethod
    def IS_CHANGED(cls, **kwargs: Any) -> str:
        payload = "|".join(
            str(kwargs.get(k, ""))
            for k in ("mode", "duration_s", *CATEGORY_NAMES)
        )
        return hashlib.sha256(payload.encode("utf-8")).hexdigest()

    def build(
        self,
        mode: str,
        duration_s: float,
        font_size: int,
        style: str = "",
        composition: str = "",
        subjects: str = "",
        environment: str = "",
        actions: str = "",
        camera: str = "",
        shots: str = "",
        diegetic_sound: str = "",
        dialogue: str = "",
        on_screen_text: str = "",
        references: str = "",
        ending_state: str = "",
    ) -> tuple[str, str]:
        del font_size
        fields = {
            "style": style,
            "composition": composition,
            "subjects": subjects,
            "environment": environment,
            "actions": actions,
            "camera": camera,
            "shots": shots,
            "diegetic_sound": diegetic_sound,
            "dialogue": dialogue,
            "on_screen_text": on_screen_text,
            "references": references,
            "ending_state": ending_state,
        }
        user = assemble_user_prompt(mode, duration_s, fields)
        return (user, H3_NINFER_SYSTEM_PROMPT)


class H3NInferSystemPrompt:
    """Editable copy of the default H3 rewrite system prompt."""

    @classmethod
    def INPUT_TYPES(cls) -> dict[str, Any]:
        return {
            "required": {
                "system_prompt": (
                    "STRING",
                    {
                        "multiline": True,
                        "default": H3_NINFER_SYSTEM_PROMPT,
                        "tooltip": "Rewrite instructions for Amp NInfer.",
                    },
                ),
            }
        }

    RETURN_TYPES = ("STRING",)
    RETURN_NAMES = ("system_prompt",)
    FUNCTION = "emit"
    CATEGORY = "h3/prompt"

    def emit(self, system_prompt: str) -> tuple[str]:
        return (system_prompt,)


NODE_CLASS_MAPPINGS = {
    "H3CategoryPrompt": H3CategoryPrompt,
    "H3NInferSystemPrompt": H3NInferSystemPrompt,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "H3CategoryPrompt": "H3 Category Prompt",
    "H3NInferSystemPrompt": "H3 NInfer System Prompt",
}
