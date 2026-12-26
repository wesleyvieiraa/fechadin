import { z } from "zod";

const esquemaEnv = z
    .object({
        NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
        LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
        API_HOST: z.string().default("0.0.0.0"),
        API_PORT: z.coerce.number().int().positive().default(3333),
        API_URL: z.url().optional(),
        APP_URL: z.url().default("http://localhost:5173"),
        ADMIN_URL: z.url().default("http://localhost:5174"),
        LANDING_URL: z.url().default("http://localhost:3000"),
        DATABASE_URL: z.string().min(1),
        REDIS_URL: z.string().min(1),
        ENCRYPTION_KEY: z.string().regex(/^[0-9a-f]{64}$/i, "Informe 32 bytes em hexadecimal (64 caracteres)."),
        WHATSAPP_PROVEDOR: z.enum(["simulado", "evolution", "meta"]).default("simulado"),
        EVOLUTION_URL: z.string().default(""),
        EVOLUTION_TOKEN: z.string().default(""),
        META_TOKEN: z.string().default(""),
        META_NUMERO_ID: z.string().default(""),
        META_APP_SECRET: z.string().default(""),
        META_VERIFY_TOKEN: z.string().default(""),
        SMTP_HOST: z.string().default(""),
        SMTP_PORT: z.coerce.number().int().positive().default(587),
        SMTP_USUARIO: z.string().default(""),
        SMTP_SENHA: z.string().default(""),
        EMAIL_REMETENTE: z.string().min(1).default("FechaDin <nao-responda@fechadin.com.br>"),
        ARMAZENAMENTO_PROVEDOR: z.enum(["local", "s3"]).default("local"),
        S3_BUCKET: z.string().default(""),
        AWS_REGION: z.string().default("us-east-1"),
        CHROMIUM_CAMINHO: z.string().default(""),
        PG_DUMP_CAMINHO: z.string().default(""),
        ANTHROPIC_API_KEY: z.string().default(""),
        OPENAI_API_KEY: z.string().default(""),
        PAGAMENTO_GATEWAY: z.enum(["simulado", "asaas"]).default("simulado"),
        ASAAS_API_KEY: z.string().default(""),
        ASAAS_BASE_URL: z.url().default("https://api-sandbox.asaas.com"),
        ASAAS_WEBHOOK_TOKEN: z.string().default(""),
        PAGAMENTO_CARENCIA_DIAS: z.coerce.number().int().min(0).default(5),
        TELEGRAM_BOT_TOKEN: z.string().default(""),
        META_PIXEL_ID: z.string().default(""),
        META_CONVERSOES_TOKEN: z.string().default(""),
        GOOGLE_ADS_DEVELOPER_TOKEN: z.string().default(""),
        GOOGLE_ADS_CLIENT_ID: z.string().default(""),
        GOOGLE_ADS_CLIENT_SECRET: z.string().default(""),
        GOOGLE_ADS_REFRESH_TOKEN: z.string().default(""),
        GOOGLE_ADS_CUSTOMER_ID: z.string().default(""),
        GOOGLE_ADS_LOGIN_CUSTOMER_ID: z.string().default(""),
        GOOGLE_ADS_CONVERSAO_CADASTRO_ID: z.string().default(""),
        GOOGLE_ADS_CONVERSAO_ASSINATURA_ID: z.string().default(""),
        GITHUB_PUBLICACAO_TOKEN: z.string().default(""),
        GITHUB_REPOSITORIO: z
            .string()
            .regex(/^(?:[\w.-]+\/[\w.-]+)?$/, "Use o formato dono/repositorio.")
            .default(""),
        SEARCH_CONSOLE_EMAIL: z.string().default(""),
        SEARCH_CONSOLE_CHAVE_PRIVADA: z.string().default(""),
        SEARCH_CONSOLE_PROPRIEDADE: z.string().default(""),
        SENTRY_DSN: z.union([z.literal(""), z.url()]).default(""),
        ADMIN_SEED_NOME: z.string().optional(),
        ADMIN_SEED_EMAIL: z.string().optional(),
        ADMIN_SEED_SENHA: z.string().optional(),
    })
    .refine((variaveis) => variaveis.NODE_ENV !== "production" || variaveis.WHATSAPP_PROVEDOR !== "simulado", {
        path: ["WHATSAPP_PROVEDOR"],
        message: "O provedor simulado não envia mensagens e não pode ser usado em produção.",
    })
    .refine(
        ({ WHATSAPP_PROVEDOR, EVOLUTION_URL, EVOLUTION_TOKEN }) =>
            WHATSAPP_PROVEDOR !== "evolution" || (URL.canParse(EVOLUTION_URL) && Boolean(EVOLUTION_TOKEN)),
        { path: ["EVOLUTION_URL"], message: "Informe EVOLUTION_URL e EVOLUTION_TOKEN para usar o Evolution Go." },
    )
    .refine(
        ({ WHATSAPP_PROVEDOR, META_TOKEN, META_NUMERO_ID, META_APP_SECRET, META_VERIFY_TOKEN }) =>
            WHATSAPP_PROVEDOR !== "meta" ||
            Boolean(META_TOKEN && META_NUMERO_ID && META_APP_SECRET && META_VERIFY_TOKEN),
        {
            path: ["META_TOKEN"],
            message: "Informe META_TOKEN, META_NUMERO_ID, META_APP_SECRET e META_VERIFY_TOKEN para usar a API oficial.",
        },
    )
    .refine(
        ({ NODE_ENV, SMTP_HOST, SMTP_USUARIO, SMTP_SENHA }) =>
            NODE_ENV !== "production" || Boolean(SMTP_HOST && SMTP_USUARIO && SMTP_SENHA),
        { path: ["SMTP_HOST"], message: "Informe SMTP_HOST, SMTP_USUARIO e SMTP_SENHA em produção." },
    )
    .refine(({ NODE_ENV, ARMAZENAMENTO_PROVEDOR }) => NODE_ENV !== "production" || ARMAZENAMENTO_PROVEDOR === "s3", {
        path: ["ARMAZENAMENTO_PROVEDOR"],
        message: "Use s3 em produção: o provedor local grava no disco da máquina.",
    })
    .refine(({ ARMAZENAMENTO_PROVEDOR, S3_BUCKET }) => ARMAZENAMENTO_PROVEDOR !== "s3" || Boolean(S3_BUCKET), {
        path: ["S3_BUCKET"],
        message: "Informe o bucket quando o armazenamento é s3.",
    })
    .refine(({ NODE_ENV, PAGAMENTO_GATEWAY }) => NODE_ENV !== "production" || PAGAMENTO_GATEWAY !== "simulado", {
        path: ["PAGAMENTO_GATEWAY"],
        message: "O gateway simulado não cobra ninguém e não pode ser usado em produção.",
    })
    .refine(
        ({ PAGAMENTO_GATEWAY, ASAAS_API_KEY, ASAAS_WEBHOOK_TOKEN }) =>
            PAGAMENTO_GATEWAY !== "asaas" || Boolean(ASAAS_API_KEY && ASAAS_WEBHOOK_TOKEN),
        { path: ["ASAAS_API_KEY"], message: "Informe ASAAS_API_KEY e ASAAS_WEBHOOK_TOKEN para usar o Asaas." },
    );

export type Env = z.infer<typeof esquemaEnv>;

/** Lê e valida as variáveis de ambiente uma única vez; lança erro descritivo quando falta alguma. */
const carregarEnv = (): Env => {
    const resultado = esquemaEnv.safeParse(process.env);

    if (!resultado.success) {
        const problemas = resultado.error.issues.map((problema) => `${problema.path.join(".")}: ${problema.message}`);

        throw new Error(`Variáveis de ambiente inválidas:\n${problemas.join("\n")}`);
    }

    return resultado.data;
};

export const env = carregarEnv();
