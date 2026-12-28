import { PermissaoAdmin } from "@fechadin/shared";
import {
    Bot,
    Building2,
    LayoutDashboard,
    LifeBuoy,
    type LucideIcon,
    Newspaper,
    Package,
    Palette,
    ReceiptText,
    ScrollText,
    Server,
    Settings,
    ShieldCheck,
    TicketPercent,
    UserSearch,
} from "lucide-react";

export type PaginaMenu = {
    titulo: string;
    rota: string;
    /** Permissão que abre a página; sem ela, todos veem. */
    permissao?: PermissaoAdmin;
};

export type ItemMenu = {
    titulo: string;
    icone: LucideIcon;
} & ((PaginaMenu & { submenu?: never }) | { rota?: never; submenu: PaginaMenu[] });

/** Itens do menu lateral, na ordem de exibição. `submenu` agrupa páginas filhas. */
export const MENU: ItemMenu[] = [
    { titulo: "Painel", icone: LayoutDashboard, rota: "/painel" },
    { titulo: "Clientes", icone: Building2, rota: "/empresas", permissao: PermissaoAdmin.CLIENTES_VISUALIZAR },
    {
        titulo: "Atendimentos",
        icone: LifeBuoy,
        rota: "/atendimentos",
        permissao: PermissaoAdmin.ATENDIMENTOS_VISUALIZAR,
    },
    { titulo: "Planos", icone: Package, rota: "/planos", permissao: PermissaoAdmin.PLANOS_VISUALIZAR },
    {
        titulo: "Cobrança",
        icone: ReceiptText,
        submenu: [
            { titulo: "Assinaturas", rota: "/assinaturas", permissao: PermissaoAdmin.ASSINATURA_VALORES },
            { titulo: "Faturas", rota: "/faturas", permissao: PermissaoAdmin.ASSINATURA_FATURAS },
        ],
    },
    { titulo: "Cupons", icone: TicketPercent, rota: "/cupons", permissao: PermissaoAdmin.CUPONS_VISUALIZAR },
    {
        titulo: "Blog",
        icone: Newspaper,
        submenu: [
            { titulo: "Posts", rota: "/blog/posts", permissao: PermissaoAdmin.BLOG_VISUALIZAR },
            { titulo: "Temas", rota: "/blog/temas", permissao: PermissaoAdmin.BLOG_VISUALIZAR },
            { titulo: "Sugestões", rota: "/blog/sugestoes", permissao: PermissaoAdmin.BLOG_VISUALIZAR },
            { titulo: "Buscas no Google", rota: "/blog/buscas", permissao: PermissaoAdmin.BLOG_VISUALIZAR },
        ],
    },
    {
        titulo: "IA",
        icone: Bot,
        submenu: [
            { titulo: "Modelos e preços", rota: "/ia/modelos", permissao: PermissaoAdmin.IA_VISUALIZAR },
            { titulo: "Tarefas", rota: "/ia/tarefas", permissao: PermissaoAdmin.IA_VISUALIZAR },
            { titulo: "Prompts", rota: "/ia/prompts", permissao: PermissaoAdmin.IA_VISUALIZAR },
            { titulo: "Câmbio", rota: "/ia/cambio", permissao: PermissaoAdmin.IA_VISUALIZAR },
            { titulo: "Custos e margem", rota: "/ia/custos", permissao: PermissaoAdmin.IA_CUSTOS },
        ],
    },
    {
        titulo: "Sistema",
        icone: Server,
        submenu: [
            { titulo: "Filas", rota: "/sistema/filas", permissao: PermissaoAdmin.SISTEMA_VISUALIZAR },
            { titulo: "Webhooks", rota: "/sistema/webhooks", permissao: PermissaoAdmin.SISTEMA_VISUALIZAR },
            { titulo: "Gateway", rota: "/sistema/gateway", permissao: PermissaoAdmin.SISTEMA_VISUALIZAR },
            { titulo: "Falhas", rota: "/sistema/falhas", permissao: PermissaoAdmin.SISTEMA_VISUALIZAR },
        ],
    },
    {
        titulo: "Auditoria",
        icone: ScrollText,
        rota: "/auditoria",
        permissao: PermissaoAdmin.AUDITORIA_VISUALIZAR,
    },
    {
        titulo: "Pedidos de titulares",
        icone: UserSearch,
        rota: "/titulares",
        permissao: PermissaoAdmin.TITULARES_ATENDER,
    },
    {
        titulo: "Acessos",
        icone: ShieldCheck,
        submenu: [
            {
                titulo: "Administradores",
                rota: "/administradores",
                permissao: PermissaoAdmin.ADMINISTRADORES_VISUALIZAR,
            },
            { titulo: "Perfis de acesso", rota: "/perfis-acesso", permissao: PermissaoAdmin.PERFIS_VISUALIZAR },
        ],
    },
    {
        titulo: "Configurações",
        icone: Settings,
        rota: "/configuracoes",
        permissao: PermissaoAdmin.CONFIGURACOES_VISUALIZAR,
    },
    ...(import.meta.env.DEV ? [{ titulo: "Componentes", icone: Palette, rota: "/componentes" }] : []),
];

/** Itens que as permissões abrem; grupo sem nenhuma página visível some. */
export const filtrarMenu = (permissoes: PermissaoAdmin[]): ItemMenu[] => {
    const podeVer = ({ permissao }: PaginaMenu) => !permissao || permissoes.includes(permissao);

    return MENU.flatMap((item): ItemMenu[] => {
        if (!item.submenu) {
            return podeVer(item) ? [item] : [];
        }

        const submenu = item.submenu.filter(podeVer);

        return submenu.length > 0 ? [{ ...item, submenu }] : [];
    });
};

export const rotaAtiva = (caminho: string, rota: string) => caminho === rota || caminho.startsWith(`${rota}/`);

/** Trilha de títulos da página atual (ex.: `["IA", "Prompts"]`); vazia quando a rota não está no menu. */
export const buscarTrilha = (caminho: string): string[] => {
    for (const item of MENU) {
        if (item.submenu) {
            const pagina = item.submenu.find((filha) => rotaAtiva(caminho, filha.rota));

            if (pagina) {
                return [item.titulo, pagina.titulo];
            }
        } else if (rotaAtiva(caminho, item.rota)) {
            return [item.titulo];
        }
    }

    return [];
};
