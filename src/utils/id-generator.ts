export const generateRandomId = (): string => {
  const prefix = "RORG";

  const randomNumber = Math.floor(100000 + Math.random() * 900000);

  return `${prefix}${randomNumber}`;
};