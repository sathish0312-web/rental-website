export type ChatBlockReason = "PHONE_NUMBER" | "WHATSAPP_LINK" | "UPI_ID";

const digitWords: Record<string, string> = {
  zero: "0",
  oh: "0",
  o: "0",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  பூஜ்ஜியம்: "0",
  பூச்சியம்: "0",
  ஒன்று: "1",
  ஒரு: "1",
  ஒன்னு: "1",
  இரண்டு: "2",
  ரெண்டு: "2",
  மூன்று: "3",
  மூணு: "3",
  நான்கு: "4",
  நாலு: "4",
  ஐந்து: "5",
  அஞ்சு: "5",
  ஆறு: "6",
  ஏழு: "7",
  எட்டு: "8",
  ஒன்பது: "9",
};

const phonePattern =
  /(?:^|[^0-9])(?:(?:0091|(?:\+?91))[\s()./-]*)?[6-9](?:[\s()./-]*[0-9]){9}(?![0-9])/;
const whatsappPattern =
  /(?:https?:\/\/)?(?:www\.)?(?:wa\.me|whatsapp\.com|api\.whatsapp\.com)\b/i;
const upiPattern =
  /(?:^|[^\w.-])[\w.-]{2,100}@[a-z0-9.-]*(?:bank|upi|ybl|ibl|axl|paytm|okaxis|oksbi|okhdfcbank|okicici|okbizaxis|fbl|apl|sbi|icici|hdfcbank|kotak|federal|idfcbank|pnb|yesbank|barodampay|cnrb|indus|unionbank)(?=$|[^\w.-])/i;

function convertNumberWords(text: string) {
  const tamilDigits = text.replace(/[௦-௯]/g, (digit) =>
    String(digit.charCodeAt(0) - 0x0be6),
  );
  return tamilDigits.replace(/[\p{L}\p{M}]+/gu, (word) => {
    const mapped = digitWords[word.toLowerCase()];
    return mapped ?? word;
  });
}

export function getChatBlockReason(body: string): ChatBlockReason | null {
  const normalized = convertNumberWords(body);
  if (phonePattern.test(normalized)) return "PHONE_NUMBER";
  if (whatsappPattern.test(body)) return "WHATSAPP_LINK";
  if (upiPattern.test(body)) return "UPI_ID";
  return null;
}
