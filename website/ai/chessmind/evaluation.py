"""Small, dependency-free quality gate calculations shared by research jobs."""
from decimal import Decimal, ROUND_CEILING


def allowed_failures(total: int, required_rate: float = .98) -> int:
    if total <= 0:
        raise ValueError('A quality gate requires at least one evaluated example')
    rate = Decimal(str(required_rate))
    if not 0 <= rate <= 1:
        raise ValueError('The required rate must be between zero and one')
    required = int((Decimal(total) * rate).to_integral_value(rounding=ROUND_CEILING))
    return total - required
