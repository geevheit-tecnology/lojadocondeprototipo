export const BRAZILIAN_STATES = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
] as const;

export type PostalAddress = {
  postalCode: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
};

export function formatPostalCode(value: string) {
  return value
    .replace(/\D/g, "")
    .slice(0, 8)
    .replace(/^(\d{5})(\d)/, "$1-$2");
}

export function formatPostalAddress(address: PostalAddress) {
  return [
    [address.street.trim(), address.number.trim()].filter(Boolean).join(", "),
    address.complement.trim(),
    address.neighborhood.trim(),
    [address.city.trim(), address.state].filter(Boolean).join("/"),
    address.postalCode ? `CEP ${address.postalCode}` : "",
  ]
    .filter(Boolean)
    .join(" - ");
}

// Only the postal code is sent to ViaCEP, never customer or order information.
export async function lookupPostalCode(
  cep: string,
  signal: AbortSignal,
): Promise<Pick<PostalAddress, "street" | "neighborhood" | "city" | "state">> {
  const digits = cep.replace(/\D/g, "");
  if (!/^\d{8}$/.test(digits)) throw new Error("Informe um CEP com 8 dígitos.");
  const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
  }).catch(() => {
    throw new Error(
      "Consulta indisponível. Tente novamente ou preencha o endereço manualmente.",
    );
  });
  if (!response.ok)
    throw new Error(
      "Consulta indisponível. Você pode preencher o endereço manualmente.",
    );
  const data = await response.json().catch(() => null);
  if (data?.erro === true || data?.erro === "true")
    throw new Error(
      "CEP não encontrado. Confira o número ou preencha manualmente.",
    );
  if (
    typeof data?.localidade !== "string" ||
    !data.localidade.trim() ||
    !BRAZILIAN_STATES.includes(data.uf) ||
    typeof data.logradouro !== "string" ||
    typeof data.bairro !== "string"
  ) {
    throw new Error(
      "Não foi possível consultar este CEP. Preencha o endereço manualmente.",
    );
  }
  return {
    street: data.logradouro,
    neighborhood: data.bairro,
    city: data.localidade,
    state: data.uf,
  };
}
