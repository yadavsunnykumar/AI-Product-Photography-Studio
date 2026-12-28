"""Initial prompt templates. They reduce drift from the real product but cannot guarantee it."""

from dataclasses import dataclass

from app.ai.options import ModelGender, ProductType, Style


@dataclass(frozen=True)
class CategoryTemplate:
    intro: str
    preserve: str
    on_model: str


TEMPLATES = {
    "clothing": CategoryTemplate(
        intro="Create a professional e-commerce fashion photograph of the clothing product "
        "shown in the reference image.",
        preserve="Preserve the original garment's colour, embroidery, fabric texture, patterns, "
        "borders, neckline, sleeves, length and overall design. Keep any logo or brand label "
        "exactly as it is. Do not redesign, replace or invent any garment details.",
        on_model="The garment is worn naturally by a realistic fashion model, with natural drape "
        "and proportions.",
    ),
    "jewellery": CategoryTemplate(
        intro="Create a premium jewellery catalogue photograph of the piece shown in the "
        "reference image.",
        preserve="Preserve the exact jewellery design, stone count and placement, metal colour, "
        "structure, proportions and decorative details. Do not add, remove or modify any "
        "component.",
        on_model="The piece is worn by a model, framed closely so its details stay sharp, at a "
        "true-to-life size.",
    ),
    "accessories": CategoryTemplate(
        intro="Create a professional catalogue photograph of the accessory shown in the "
        "reference image.",
        preserve="Preserve the original shape, colour, material texture, stitching, hardware, "
        "proportions, logos and brand details. Do not add, remove or redesign anything.",
        on_model="A model wears or carries the accessory, which stays the clear focus at a "
        "true-to-life size.",
    ),
}

STYLES = {
    Style.STUDIO: "Professional studio photography on a clean seamless backdrop.",
    Style.WHITE_BACKGROUND: "E-commerce listing photograph on a pure white (#FFFFFF) background "
    "with a soft contact shadow, product centred and fully visible, no props.",
    Style.LUXURY: "Luxury campaign photography with rich, restrained surfaces and elegant light.",
    Style.LIFESTYLE: "Lifestyle photography in a believable real-world setting, shallow depth of "
    "field, product in sharp focus.",
    Style.EDITORIAL: "Fashion magazine editorial photography with considered composition. No "
    "text or mastheads.",
    Style.MODEL: "Catalogue model photography.",
}


@dataclass(frozen=True)
class PromptInput:
    category: str
    style: Style
    aspect_ratio: str
    product_type: ProductType | None = None
    description: str | None = None
    background: str | None = None
    lighting: str | None = None
    model_gender: ModelGender | None = None
    model_appearance: str | None = None
    pose: str | None = None

    @property
    def uses_model(self) -> bool:
        if self.style == Style.WHITE_BACKGROUND:
            return False
        return self.style == Style.MODEL or bool(
            self.model_gender or self.model_appearance or self.pose
        )


def build_prompt(data: PromptInput) -> str:
    template = TEMPLATES[data.category]
    lines = [template.intro, template.preserve, STYLES[data.style]]
    if data.product_type:
        lines.append(f"Product type: {data.product_type.replace('_', ' ')}.")
    if data.uses_model:
        lines.append(template.on_model)
        model = [f"Adult {data.model_gender} model" if data.model_gender else "Adult model"]
        if data.model_appearance:
            model.append(f"appearance: {data.model_appearance}")
        if data.pose:
            model.append(f"pose: {data.pose}")
        lines.append("; ".join(model) + ".")
    else:
        lines.append("Show the product only, without any person.")
    if data.background and data.style != Style.WHITE_BACKGROUND:
        lines.append(f"Background: {data.background}.")
    if data.lighting:
        lines.append(f"Lighting: {data.lighting}.")
    if data.description:
        lines.append(
            f"Seller's description, for context only: {data.description.strip()}"
        )
    lines.append(
        f"Compose for a {data.aspect_ratio} frame. Photorealistic, with realistic lighting, "
        "shadows and reflections. No added text, watermarks or logos. The preservation "
        "requirements above override everything else."
    )
    return "\n".join(lines)
