export function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

export function formatCep(value: string) {
  const digits = digitsOnly(value).slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export function formatCnpj(value: string) {
  const digits = digitsOnly(value).slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length <= 12) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

export function formatCpfCnpj(value: string) {
  const digits = digitsOnly(value).slice(0, 14);
  return digits.length > 11 ? formatCnpj(digits) : formatCpf(digits);
}

export function formatCpf(value: string) {
  const digits = digitsOnly(value).slice(0, 11);
  const a = digits.slice(0, 3);
  const b = digits.slice(3, 6);
  const c = digits.slice(6, 9);
  const d = digits.slice(9, 11);
  if (digits.length <= 3) return a;
  if (digits.length <= 6) return `${a}.${b}`;
  if (digits.length <= 9) return `${a}.${b}.${c}`;
  return `${a}.${b}.${c}-${d}`;
}

export function formatPhone(value: string) {
  const digits = digitsOnly(value).slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

/** DDI 55 + DDD + número, sem sinais — o que o WhatsApp Web espera. */
export function toWhatsAppPhone(value: string) {
  const digits = digitsOnly(value);
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) return digits;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return null;
}

/** Link wa.me a partir do número da loja (com ou sem DDI). */
export function whatsAppMeUrl(value: string) {
  const phone = toWhatsAppPhone(value);
  return phone ? `https://wa.me/${phone}` : null;
}

/** Exibição (DDD) + número a partir do WhatsApp salvo — sem campo paralelo. */
export function formatWhatsAppDisplay(value: string) {
  const phone = toWhatsAppPhone(value);
  if (!phone) return formatPhone(digitsOnly(value));
  return formatPhone(phone.slice(2));
}

function cpfCheckDigit(base: string, factor: number) {
  let total = 0;
  for (const char of base) {
    total += Number(char) * factor;
    factor -= 1;
  }
  const rest = (total * 10) % 11;
  return rest === 10 ? 0 : rest;
}

export function isValidCpf(value: string) {
  const cpf = digitsOnly(value);
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;
  const d1 = cpfCheckDigit(cpf.slice(0, 9), 10);
  const d2 = cpfCheckDigit(cpf.slice(0, 10), 11);
  return d1 === Number(cpf[9]) && d2 === Number(cpf[10]);
}

export function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export type CepAddress = {
  street: string;
  neighborhood: string;
  city: string;
  state: string;
};

export async function lookupCep(value: string): Promise<CepAddress | null> {
  const cep = digitsOnly(value);
  if (cep.length !== 8) return null;
  const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
  if (!response.ok) return null;
  const data = (await response.json()) as {
    erro?: boolean;
    logradouro?: string;
    bairro?: string;
    localidade?: string;
    uf?: string;
  };
  if (data.erro || !data.localidade || !data.uf) return null;
  return {
    street: data.logradouro ?? "",
    neighborhood: data.bairro ?? "",
    city: data.localidade,
    state: data.uf,
  };
}
