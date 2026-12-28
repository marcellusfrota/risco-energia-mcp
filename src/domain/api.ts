/** Recorte da API `/v1`: só os campos usados nas respostas. */

export interface MunicipalityDto {
  readonly code: string;
  readonly name: string;
  readonly circuitCount: number;
  readonly hours: number | null;
  readonly interruptions: number | null;
  /** De 1 (mais horas sem energia) até o número de cidades com ficha no estado. */
  readonly position: number;
  readonly chances: { readonly week: number | null; readonly month: number | null };
  /** Parte das horas do ano em cada mês, de janeiro a dezembro. */
  readonly monthShares: readonly number[];
  /** Na ordem de `MetaDto.causes`. */
  readonly causeShares: readonly number[];
  readonly distributors: readonly { readonly code: string; readonly name: string }[];
}

export interface StateDto {
  readonly hours: number | null;
  readonly interruptions: number | null;
}

/** Distribuidora com as notas do teste final: um item por critério fora do limite de qualidade (D-053). */
export interface DistributorDto {
  readonly code: string;
  readonly name: string;
  readonly notes: { readonly week: readonly unknown[]; readonly month: readonly unknown[] };
}

export interface MetaDto {
  readonly notice: string;
  readonly forecast: {
    readonly weekLabel: string;
    readonly monthLabel: string;
    readonly dataUntilLabel: string;
    readonly todayLabel: string;
  };
  readonly sheet: {
    readonly label: string;
    readonly excludedLabel: string | null;
    /** Interrupções mais curtas ficam de fora dos números. Nulo onde entram todas; ausente na API antiga. */
    readonly minimumMinutes?: number | null;
  };
  readonly monthProfile: { readonly label: string };
  readonly causes: readonly { readonly key: string; readonly name: string }[];
  readonly coverage: { readonly municipalities: number };
  readonly state: { readonly code: string; readonly abbreviation: string; readonly name: string };
  readonly distributors: readonly DistributorDto[];
}
