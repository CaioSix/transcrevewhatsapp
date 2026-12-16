# transcrevewhatsapp

Aplicação web em **React (JavaScript)** com backend em **Vercel Serverless Functions** para transformar textos e exportações do WhatsApp em apostilas formatadas prontas para **Word (`.docx`)** e **PDF (`.pdf`)**.

## Recursos
- Colar texto direto do WhatsApp ou importar arquivo `.txt` / `.md`
- Limpeza automática de timestamps, `[Forwarded]`, mensagens de sistema e prompts de IA
- Pré-visualização ao vivo em formato editorial A4 (capa, sumário, banners, cartões de vocabulário, tabelas gramaticais, lacunas padronizadas e gabarito)
- Exportação em **Word (`.docx`)** via `/api/export-docx` (`docx`)
- Exportação em **PDF (`.pdf`)** via `/api/export-pdf` (`pdfmake`)

## Como rodar localmente

```bash
npm install
npm run dev
```

## Deploy na Vercel

Conecte este repositório no painel da Vercel (preset **Vite**) ou rode `npx vercel`.
