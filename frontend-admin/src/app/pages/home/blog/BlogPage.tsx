import { PermissaoAdmin } from "@fechadin/shared";
import { Navigate, Route, Routes } from "react-router";

import { usePode } from "../../../queries/autenticacao.queries";
import BuscasBlog from "./BuscasBlog";
import DetalhePost from "./DetalhePost";
import ListaPosts from "./ListaPosts";
import NovoPost from "./NovoPost";
import SugestoesBlog from "./SugestoesBlog";
import TemasBlog from "./TemasBlog";

export default function BlogPage() {
    const pode = usePode();

    return (
        <Routes>
            <Route path="posts" element={<ListaPosts />} />
            {pode(PermissaoAdmin.BLOG_EDITAR) ? <Route path="posts/novo" element={<NovoPost />} /> : null}
            <Route path="posts/:postId" element={<DetalhePost />} />
            <Route path="temas" element={<TemasBlog />} />
            <Route path="sugestoes" element={<SugestoesBlog />} />
            <Route path="buscas" element={<BuscasBlog />} />
            <Route path="*" element={<Navigate to="/blog/posts" replace />} />
        </Routes>
    );
}
