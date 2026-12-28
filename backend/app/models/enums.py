from enum import StrEnum


class ProductCategory(StrEnum):
    CLOTHING = "clothing"
    JEWELLERY = "jewellery"
    ACCESSORIES = "accessories"


class GenerationStatus(StrEnum):
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


def sql_in(column: str, enum: type[StrEnum]) -> str:
    values = ", ".join(f"'{member.value}'" for member in enum)
    return f"{column} IN ({values})"
