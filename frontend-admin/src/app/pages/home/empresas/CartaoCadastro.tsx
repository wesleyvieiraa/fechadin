import {
    aplicarMascaraDocumento,
    type EmpresaDetalhada,
    formatarDia,
    formatarWaId,
    NOMES_RAMO_ATIVIDADE,
} from "@fechadin/shared";

import Cartao from "../../../components/Cartao";
import ListaDados from "../../../components/ListaDados";

export default function CartaoCadastro({ empresa }: { empresa: EmpresaDetalhada }) {
    return (
        <Cartao titulo="Cadastro">
            <ListaDados
                dados={[
                    { rotulo: "Responsável", valor: empresa.nome_dono },
                    { rotulo: "WhatsApp", valor: formatarWaId(empresa.wa_id) },
                    { rotulo: "E-mail", valor: empresa.email },
                    {
                        rotulo: "CPF ou CNPJ",
                        valor: empresa.documento ? aplicarMascaraDocumento(empresa.documento) : "-",
                    },
                    { rotulo: "Ramo", valor: empresa.ramo_outro ?? NOMES_RAMO_ATIVIDADE[empresa.ramo] },
                    { rotulo: "Cliente desde", valor: formatarDia(empresa.criado_em) },
                ]}
            />
        </Cartao>
    );
}
