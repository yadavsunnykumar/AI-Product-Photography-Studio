from pydantic import BaseModel


class Envelope[T](BaseModel):
    success: bool = True
    data: T
