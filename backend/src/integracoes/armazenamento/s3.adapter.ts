import {
    DeleteObjectCommand,
    GetObjectCommand,
    paginateListObjectsV2,
    PutObjectCommand,
    S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";

import { type ProvedorArmazenamento, VALIDADE_URL_SEGUNDOS } from "./armazenamento";

/** A credencial vem da cadeia padrão do SDK (IAM Role na AWS), nunca de variável nossa. */
export const criarProvedorS3 = ({ bucket, regiao }: { bucket: string; regiao: string }): ProvedorArmazenamento => {
    const cliente = new S3Client({ region: regiao });

    return {
        enviar: async (chave, conteudo, tipo, etiquetas = {}) => {
            const tagging = new URLSearchParams(etiquetas).toString() || undefined;

            await cliente.send(
                new PutObjectCommand({
                    Bucket: bucket,
                    Key: chave,
                    Body: conteudo,
                    ContentType: tipo,
                    Tagging: tagging,
                }),
            );
        },
        enviarArquivo: async (chave, caminho, tipo) => {
            // O PutObject aceita até 5 GB; o tamanho informado deixa o SDK enviar o arquivo em fluxo.
            const { size } = await stat(caminho);

            await cliente.send(
                new PutObjectCommand({
                    Bucket: bucket,
                    Key: chave,
                    Body: createReadStream(caminho),
                    ContentLength: size,
                    ContentType: tipo,
                }),
            );
        },
        ler: async (chave) => {
            const { Body } = await cliente.send(new GetObjectCommand({ Bucket: bucket, Key: chave }));

            return Buffer.from(await Body!.transformToByteArray());
        },
        remover: async (chave) => {
            await cliente.send(new DeleteObjectCommand({ Bucket: bucket, Key: chave }));
        },
        listar: async (prefixo) => {
            const chaves: string[] = [];

            for await (const { Contents = [] } of paginateListObjectsV2(
                { client: cliente },
                { Bucket: bucket, Prefix: prefixo },
            )) {
                chaves.push(...Contents.map(({ Key }) => Key!));
            }

            return chaves;
        },
        assinarUrl: (chave) => {
            return getSignedUrl(cliente, new GetObjectCommand({ Bucket: bucket, Key: chave }), {
                expiresIn: VALIDADE_URL_SEGUNDOS,
            });
        },
    };
};
