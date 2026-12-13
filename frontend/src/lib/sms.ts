// Same counting rules as the server (backend/app/services/sms_utils.py):
// GSM-7 text is 160 characters in one SMS and 153 per part when split; anything
// else (Bangla, emoji, curly quotes) is Unicode: 70 and 67. GSM extension
// characters count as two.
const GSM_BASIC =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM_EXTENDED = "^{}\\[~]|€\f";

export interface SmsCount {
  length: number;
  segments: number;
  unicode: boolean;
}

export function smsSegments(text: string): SmsCount {
  let gsm = true;
  let gsmLength = 0;
  for (const char of text) {
    if (GSM_BASIC.includes(char)) gsmLength += 1;
    else if (GSM_EXTENDED.includes(char)) gsmLength += 2;
    else {
      gsm = false;
      break;
    }
  }
  const length = gsm ? gsmLength : text.length; // text.length counts UTF-16 units, like the server
  const single = gsm ? 160 : 70;
  const multi = gsm ? 153 : 67;
  const segments = length === 0 ? 0 : length <= single ? 1 : Math.ceil(length / multi);
  return { length, segments, unicode: !gsm };
}
