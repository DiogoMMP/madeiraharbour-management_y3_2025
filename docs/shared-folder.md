📘 planning.md — Backend Tasks for Copilot (US 3.5.4 – Public Folder)

(Versão exclusiva para o Copilot — apenas tarefas do backend.)

✅ Objetivo do backend

Implementar suporte completo para a “Public Folder”, garantindo:

Listagem e download acessível a qualquer utilizador autenticado

Upload e delete exclusivos para ADMIN

Auditoria completa de todas as operações

Integração com a pasta física definida no .env

Middleware de autenticação mock

Middleware de auditoria

Serviço para gestão dos ficheiros na pasta pública

📂 1. Estrutura de diretórios

Criar:

backend/
├─ server.js
├─ config.js
├─ .env
├─ routes/
│  └─ publicFolder.routes.js
├─ services/
│  └─ publicFolder.service.js
├─ middleware/
│  ├─ auth.middleware.js
│  └─ audit.middleware.js
└─ tmp/


A pasta tmp/ será usada pelo Multer para armazenar uploads temporários.

⚙️ 2. Criar .env

Adicionar:

PUBLIC_FOLDER_PATH=/srv/port_public
AUDIT_LOG_PATH=/var/log/port_public_access.log
PORT=3000

⚙️ 3. Criar config.js

Criar módulo que exporta as variáveis do .env:

publicFolderPath

auditLogPath

port

📦 4. Criar publicFolder.service.js

Criar classe com métodos:

listFiles()

Ler ficheiros da pasta pública

Retornar array de objetos:

name

size

createdAt

modifiedAt

getFileStream(filename)

Garantir nome seguro com path.basename

Criar caminho absoluto

Validar existência do ficheiro

Retornar { path, name }

saveFile(file)

Mover ficheiro do diretório temp para a pasta pública

Retornar { name }

deleteFile(filename)

Validar existência e remover o ficheiro

🔐 5. Criar auth.middleware.js
Mock de autenticação

Ler headers:

X-User-Id

X-User-Role

Preencher:

req.user = { id, role }

Criar função ensureAdmin()

Verificar:

req.user.role === "ADMIN"


Caso contrário → devolver 403 Forbidden

📝 6. Criar audit.middleware.js

Middleware que:

Recebe parâmetro: actionName

No evento res.on("finish") escreve log com:

timestamp

method

originalUrl

userId

role

file

HTTP status

duração

Usar:

fs.appendFileSync(AUDIT_LOG_PATH, JSON.stringify(entry) + "\n")

🌐 7. Criar publicFolder.routes.js
Importar:

express

multer

publicFolder.service

auth.middleware

audit.middleware

GET /public-folder/files

Middleware:

auth

auditLogger("list-files")

Acção:

Obter lista via publicFolderService.listFiles()

Retornar JSON

GET /public-folder/file/:file

Middleware:

auth

auditLogger("download-file")

Acção:

Obter { path, name }

Enviar com res.download()

POST /public-folder/upload

Middleware:

auth

ensureAdmin

multer.single("file")

auditLogger("upload-file")

Acção:

Usar saveFile()

Retornar { saved: name }

DELETE /public-folder/:file

Middleware:

auth

ensureAdmin

auditLogger("delete-file")

Acção:

Usar deleteFile()

Retornar { deleted: name }

🚀 8. Criar server.js

Implementar:

Importar express

express.json()

morgan("dev")

Montar rota:

app.use("/public-folder", publicFolderRoutes)


Criar endpoint /health

Arrancar servidor na porta do .env