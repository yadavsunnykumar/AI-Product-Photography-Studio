"""Structured generation settings shared by the API, prompts and providers."""

from enum import StrEnum


class Style(StrEnum):
    STUDIO = "studio"
    WHITE_BACKGROUND = "white_background"
    LUXURY = "luxury"
    LIFESTYLE = "lifestyle"
    EDITORIAL = "editorial"
    MODEL = "model"


class AspectRatio(StrEnum):
    SQUARE = "1:1"
    PORTRAIT_4_5 = "4:5"
    PORTRAIT_3_4 = "3:4"
    PORTRAIT_2_3 = "2:3"
    LANDSCAPE = "16:9"
    STORY = "9:16"


class ModelGender(StrEnum):
    FEMALE = "female"
    MALE = "male"


class ProductType(StrEnum):
    SAREE = "saree"
    KURTI = "kurti"
    SHIRT = "shirt"
    DRESS = "dress"
    T_SHIRT = "t_shirt"
    TRADITIONAL_OUTFIT = "traditional_outfit"
    NECKLACE = "necklace"
    EARRINGS = "earrings"
    RING = "ring"
    BRACELET = "bracelet"
    BANGLES = "bangles"
    BAG = "bag"
    WATCH = "watch"
    SHOES = "shoes"


PRODUCT_TYPES = {
    "clothing": {
        ProductType.SAREE,
        ProductType.KURTI,
        ProductType.SHIRT,
        ProductType.DRESS,
        ProductType.T_SHIRT,
        ProductType.TRADITIONAL_OUTFIT,
    },
    "jewellery": {
        ProductType.NECKLACE,
        ProductType.EARRINGS,
        ProductType.RING,
        ProductType.BRACELET,
        ProductType.BANGLES,
    },
    "accessories": {ProductType.BAG, ProductType.WATCH, ProductType.SHOES},
}
