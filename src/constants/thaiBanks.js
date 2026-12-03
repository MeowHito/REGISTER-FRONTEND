// Banks an organizer can be paid into. `value` (the Thai name) is what gets stored on the user,
// so exports and contracts read naturally; `en` is only for the English UI.
export const THAI_BANKS = [
  { value: "ธนาคารกรุงเทพ", en: "Bangkok Bank" },
  { value: "ธนาคารกสิกรไทย", en: "Kasikornbank" },
  { value: "ธนาคารกรุงไทย", en: "Krungthai Bank" },
  { value: "ธนาคารไทยพาณิชย์", en: "Siam Commercial Bank" },
  { value: "ธนาคารกรุงศรีอยุธยา", en: "Bank of Ayudhya (Krungsri)" },
  { value: "ธนาคารทหารไทยธนชาต", en: "TMBThanachart Bank (ttb)" },
  { value: "ธนาคารออมสิน", en: "Government Savings Bank" },
  { value: "ธนาคารเพื่อการเกษตรและสหกรณ์การเกษตร", en: "BAAC" },
  { value: "ธนาคารอาคารสงเคราะห์", en: "Government Housing Bank" },
  { value: "ธนาคารยูโอบี", en: "UOB" },
  { value: "ธนาคารซีไอเอ็มบี ไทย", en: "CIMB Thai" },
  { value: "ธนาคารเกียรตินาคินภัทร", en: "Kiatnakin Phatra Bank" },
  { value: "ธนาคารทิสโก้", en: "TISCO Bank" },
  { value: "ธนาคารแลนด์ แอนด์ เฮ้าส์", en: "Land and Houses Bank" },
  { value: "ธนาคารไอซีบีซี (ไทย)", en: "ICBC (Thai)" },
  { value: "ธนาคารอิสลามแห่งประเทศไทย", en: "Islamic Bank of Thailand" },
  { value: "ธนาคารไทยเครดิต", en: "Thai Credit Bank" },
];

export const thaiBankOptions = (lang) =>
  THAI_BANKS.map((b) => ({ value: b.value, label: lang === "th" ? b.value : `${b.en} (${b.value})` }));
