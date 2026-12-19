export type PaginaResultado<Registro> = {
    data: Registro[];
    total: number;
    page: number;
    rows: number;
};
