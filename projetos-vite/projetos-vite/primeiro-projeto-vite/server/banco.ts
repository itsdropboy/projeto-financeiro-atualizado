import mariadb from "mariadb";
import { randomUUID } from "node:crypto";
import type { DadosDespesa, Despesa, Usuario } from "../src/types.ts";

const pool = mariadb.createPool({
  host: process.env.DB_HOST ?? "localhost",
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  connectionLimit: 5,
  dateStrings: true,
  decimalAsNumber: true,
});

type UsuarioLinha = {
  id: string;
  nomeCompleto: string;
  email: string;
  telefone: string;
  cpf: string;
  senhaHash: string;
  criadoEm: string;
};

type DespesaLinha = {
  id: string;
  usuarioId: string;
  titulo: string;
  valor: number | string;
  categoria: Despesa["categoria"];
  data: string;
};

function converterUsuario(linha: UsuarioLinha): Usuario {
  return {
    ...linha,
    criadoEm: linha.criadoEm,
  };
}

function converterDespesa(linha: DespesaLinha): Despesa {
  return {
    ...linha,
    valor: Number(linha.valor),
  };
}

/* ---------- Tabela: usuarios ---------- */

export async function buscarUsuarioPorEmail(
  email: string,
): Promise<Usuario | undefined> {
  const emailNormalizado = email.trim().toLowerCase();

  const linhas = await pool.query(
    `SELECT id, nomeCompleto, email, telefone, cpf, senhaHash,
     DATE_FORMAT(criadoEm, '%Y-%m-%dT%H:%i:%s.000Z') AS criadoEm
     FROM usuarios WHERE email = ? LIMIT 1`,
    [emailNormalizado],
  ) as UsuarioLinha[];

  return linhas.length ? converterUsuario(linhas[0]) : undefined;
}

export async function buscarUsuarioPorCpf(
  cpf: string,
): Promise<Usuario | undefined> {
  const linhas = await pool.query(
    `SELECT id, nomeCompleto, email, telefone, cpf, senhaHash,
     DATE_FORMAT(criadoEm, '%Y-%m-%dT%H:%i:%s.000Z') AS criadoEm
     FROM usuarios WHERE cpf = ? LIMIT 1`,
    [cpf],
  ) as UsuarioLinha[];

  return linhas.length ? converterUsuario(linhas[0]) : undefined;
}

export async function buscarUsuarioPorId(
  idUsuario: string,
): Promise<Usuario | undefined> {
  const linhas = await pool.query(
    `SELECT id, nomeCompleto, email, telefone, cpf, senhaHash,
     DATE_FORMAT(criadoEm, '%Y-%m-%dT%H:%i:%s.000Z') AS criadoEm
     FROM usuarios WHERE id = ? LIMIT 1`,
    [idUsuario],
  ) as UsuarioLinha[];

  return linhas.length ? converterUsuario(linhas[0]) : undefined;
}

export async function inserirUsuario(
  dadosUsuario: Omit<Usuario, "id" | "criadoEm">,
): Promise<Usuario> {
  const novoUsuario: Usuario = {
    ...dadosUsuario,
    id: randomUUID(),
    criadoEm: new Date().toISOString(),
  };

  await pool.query(
    `INSERT INTO usuarios
     (id, nomeCompleto, email, telefone, cpf, senhaHash, criadoEm)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      novoUsuario.id,
      novoUsuario.nomeCompleto,
      novoUsuario.email,
      novoUsuario.telefone,
      novoUsuario.cpf,
      novoUsuario.senhaHash,
      novoUsuario.criadoEm.slice(0, 19).replace("T", " "),
    ],
  );

  return novoUsuario;
}

/* ---------- Tabela: despesas ---------- */

export async function listarDespesasDoUsuario(
  idUsuario: string,
): Promise<Despesa[]> {
  const linhas = await pool.query(
    `SELECT id, usuarioId, titulo, valor, categoria,
     DATE_FORMAT(data, '%Y-%m-%d') AS data
     FROM despesas
     WHERE usuarioId = ?
     ORDER BY data DESC`,
    [idUsuario],
  ) as DespesaLinha[];

  return linhas.map(converterDespesa);
}

export async function inserirDespesa(
  idUsuario: string,
  dadosDespesa: DadosDespesa,
): Promise<Despesa> {
  const novaDespesa: Despesa = {
    id: randomUUID(),
    usuarioId: idUsuario,
    titulo: dadosDespesa.titulo.trim(),
    valor: dadosDespesa.valor,
    categoria: dadosDespesa.categoria,
    data: dadosDespesa.data,
  };

  await pool.query(
    `INSERT INTO despesas
     (id, usuarioId, titulo, valor, categoria, data)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      novaDespesa.id,
      novaDespesa.usuarioId,
      novaDespesa.titulo,
      novaDespesa.valor,
      novaDespesa.categoria,
      novaDespesa.data,
    ],
  );

  return novaDespesa;
}

export async function atualizarDespesa(
  idUsuario: string,
  idDespesa: string,
  dadosDespesa: DadosDespesa,
): Promise<Despesa | null> {
  const resultado = await pool.query(
    `UPDATE despesas
     SET titulo = ?, valor = ?, categoria = ?, data = ?
     WHERE id = ? AND usuarioId = ?`,
    [
      dadosDespesa.titulo.trim(),
      dadosDespesa.valor,
      dadosDespesa.categoria,
      dadosDespesa.data,
      idDespesa,
      idUsuario,
    ],
  ) as { affectedRows: number };

  if (resultado.affectedRows === 0) {
    return null;
  }

  return {
    id: idDespesa,
    usuarioId: idUsuario,
    titulo: dadosDespesa.titulo.trim(),
    valor: dadosDespesa.valor,
    categoria: dadosDespesa.categoria,
    data: dadosDespesa.data,
  };
}

export async function removerDespesa(
  idUsuario: string,
  idDespesa: string,
): Promise<boolean> {
  const resultado = await pool.query(
    `DELETE FROM despesas WHERE id = ? AND usuarioId = ?`,
    [idDespesa, idUsuario],
  ) as { affectedRows: number };

  return resultado.affectedRows > 0;
}
