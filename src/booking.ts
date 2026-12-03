export function calculateTotalPrice(
  pricePerNight: number,
  nights: number
): number {
  if (nights < 1) {
    throw new Error("A booking must be at least 1 night");
  }
  return pricePerNight * nights;
}
