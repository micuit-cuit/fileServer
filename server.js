#! /usr/bin/env bun
//definition du .env
import "dotenv/config";
const envPath = "/home/micuit-cuit/Documents/dev/fileServer/.env";
import { file } from "bun";
import path from "path";
import fs from "fs";
import { config } from "dotenv";
config({ path: envPath });

// Configuration
const PORT = process.env.PORT || 5500;
const PASSWORD = process.env.SERVER_PASSWORD || "yIrKm%daBnjVLa&Nxcz8f2ItG&67qG3F^MnDTd6TZOOG18Xcsfw3d^X&#&h*Vy5&";
const ROOT_DIR = process.cwd();
const PASSWORD_LOG_FILE = process.env.PASSWORD_LOG_FILE || "./password_attempts.log";

// Session simple en mémoire
const sessions = new Map();

// Stockage des tentatives de connexion par IP
const loginAttempts = new Map(); // { ip: { count: number, lastAttempt: timestamp, blockedUntil: timestamp } }

// Configuration de sécurité
const MAX_LOGIN_ATTEMPTS = 5;
const BLOCK_DURATION = 15 * 60 * 1000; // 15 minutes en millisecondes

// Génération d'un token de session
function generateSessionToken() {
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

// Gestion des tentatives de connexion
function recordFailedAttempt(ip) {
    const now = Date.now();
    const attempt = loginAttempts.get(ip) || { count: 0, lastAttempt: 0, blockedUntil: 0 };
    
    attempt.count++;
    attempt.lastAttempt = now;
    
    if (attempt.count >= MAX_LOGIN_ATTEMPTS) {
        attempt.blockedUntil = now + BLOCK_DURATION;
    }
    
    loginAttempts.set(ip, attempt);
    return attempt;
}

function resetLoginAttempts(ip) {
    loginAttempts.delete(ip);
}

function isIpBlocked(ip) {
    const attempt = loginAttempts.get(ip);
    if (!attempt) return false;
    
    const now = Date.now();
    
    // Vérifier si le blocage est expiré
    if (attempt.blockedUntil > 0 && now > attempt.blockedUntil) {
        loginAttempts.delete(ip); // Nettoyer l'entrée expirée
        return false;
    }
    
    return attempt.count >= MAX_LOGIN_ATTEMPTS && attempt.blockedUntil > now;
}

function getLoginAttemptInfo(ip) {
    return loginAttempts.get(ip) || { count: 0, lastAttempt: 0, blockedUntil: 0 };
}

// Middleware d'authentification
function requireAuth(request) {
    const cookies = parseCookies(request.headers.get("cookie") || "");
    const sessionToken = cookies.session;
    return sessions.has(sessionToken);
}

// Parser les cookies
function parseCookies(cookieHeader) {
    const cookies = {};
    cookieHeader.split(";").forEach(cookie => {
        const [name, ...rest] = cookie.split("=");
        if (name) {
            cookies[name.trim()] = rest.join("=").trim();
        }
    });
    return cookies;
}

// Formatage de la taille des fichiers
function formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Génération de l'interface HTML
function generateFileManagerHTML(currentPath, files, error = null) {
    const relativePath = path.relative(ROOT_DIR, currentPath);
    const breadcrumbs = relativePath ? relativePath.split(path.sep) : [];
    
    return `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Gestionnaire de Fichiers</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.6; }
        .header { background: #2c3e50; color: white; padding: 1rem; }
        .breadcrumb { padding: 0.5rem 1rem; background: #ecf0f1; border-bottom: 1px solid #bdc3c7; }
        .breadcrumb a { text-decoration: none; color: #3498db; }
        .breadcrumb a:hover { text-decoration: underline; }
        .toolbar { padding: 1rem; background: #f8f9fa; border-bottom: 1px solid #dee2e6; }
        .upload-area { border: 2px dashed #3498db; padding: 2rem; text-align: center; border-radius: 8px; margin-bottom: 1rem; }
        .upload-area.dragover { background: #e3f2fd; }
        .file-list { padding: 1rem; }
        .file-item { display: flex; align-items: center; padding: 0.75rem; border-bottom: 1px solid #eee; }
        .file-item:hover { background: #f8f9fa; }
        .file-icon { width: 24px; margin-right: 0.75rem; }
        .file-name { flex: 1; }
        .file-size { margin-right: 1rem; color: #666; font-size: 0.875rem; }
        .file-actions { display: flex; gap: 0.5rem; }
        .btn { padding: 0.375rem 0.75rem; border: none; border-radius: 4px; cursor: pointer; text-decoration: none; display: inline-block; }
        .btn-primary { background: #3498db; color: white; }
        .btn-danger { background: #e74c3c; color: white; }
        .btn:hover { opacity: 0.9; }
        .alert { padding: 0.75rem 1rem; margin: 1rem; border-radius: 4px; }
        .alert-error { background: #f8d7da; color: #721c24; border: 1px solid #f5c6cb; }
        .logout { float: right; }
    </style>
</head>
<body>
    <div class="header">
        <h1>Gestionnaire de Fichiers</h1>
        <a href="/logout" class="btn btn-danger logout">Déconnexion</a>
    </div>
    
    <div class="breadcrumb">
        <a href="/">/</a>
        ${breadcrumbs.map((part, index) => {
            const pathParts = breadcrumbs.slice(0, index + 1);
            const fullPath = '/' + pathParts.join('/');
            return ` / <a href="${fullPath}">${part}</a>`;
        }).join('')}
    </div>
    
    ${error ? `<div class="alert alert-error">${error}</div>` : ''}
    
    <div class="toolbar">
        <div class="upload-area" id="upload-area">
            <p>Glissez-déposez des fichiers ici ou <input type="file" id="file-input" multiple style="display:none"><label for="file-input" class="btn btn-primary">Sélectionnez des fichiers</label></p>
            <div id="upload-progress"></div>
        </div>
    </div>
    
    <div class="file-list">
        ${files.length === 0 ? '<p>Aucun fichier dans ce dossier.</p>' : ''}
        ${files.map(file => `
            <div class="file-item">
                <div class="file-icon">
                    ${file.isDirectory ? '📁' : '📄'}
                </div>
                <div class="file-name">
                    ${file.isDirectory 
                        ? `<a href="${relativePath ? '/' + relativePath + '/' + file.name : '/' + file.name}">${file.name}</a>`
                        : file.name
                    }
                </div>
                <div class="file-size">
                    ${file.isDirectory ? '' : formatBytes(file.size)}
                </div>
                <div class="file-actions">
                    ${!file.isDirectory ? `<a href="/download${relativePath ? '/' + relativePath : ''}/${file.name}" class="btn btn-primary" download>Télécharger</a>` : ''}
                    <button class="btn btn-danger" onclick="deleteFile('${file.name}', ${file.isDirectory})">Supprimer</button>
                </div>
            </div>
        `).join('')}
    </div>

    <script>
        const currentPath = '${relativePath}';
        
        // Upload functionality
        const uploadArea = document.getElementById('upload-area');
        const fileInput = document.getElementById('file-input');
        const uploadProgress = document.getElementById('upload-progress');

        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });

        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('dragover');
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            handleFiles(e.dataTransfer.files);
        });

        fileInput.addEventListener('change', (e) => {
            handleFiles(e.target.files);
        });

        async function handleFiles(files) {
            for (const file of files) {
                await uploadFile(file);
            }
            location.reload();
        }

        async function uploadFile(file) {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('path', currentPath);

            const progressDiv = document.createElement('div');
            progressDiv.innerHTML = \`Envoi de \${file.name}... <span id="progress-\${file.name}">0%</span>\`;
            uploadProgress.appendChild(progressDiv);

            try {
                const response = await fetch('/upload', {
                    method: 'POST',
                    body: formData
                });

                if (response.ok) {
                    progressDiv.innerHTML = \`✅ \${file.name} envoyé avec succès\`;
                } else {
                    progressDiv.innerHTML = \`❌ Erreur lors de l'envoi de \${file.name}\`;
                }
            } catch (error) {
                progressDiv.innerHTML = \`❌ Erreur lors de l'envoi de \${file.name}\`;
            }

            setTimeout(() => progressDiv.remove(), 3000);
        }

        async function deleteFile(name, isDirectory) {
            if (confirm(\`Êtes-vous sûr de vouloir supprimer \${isDirectory ? 'le dossier' : 'le fichier'} "\${name}" ?\`)) {
                try {
                    const response = await fetch('/delete', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ 
                            name: name, 
                            path: currentPath,
                            isDirectory: isDirectory
                        })
                    });

                    if (response.ok) {
                        location.reload();
                    } else {
                        alert('Erreur lors de la suppression');
                    }
                } catch (error) {
                    alert('Erreur lors de la suppression');
                }
            }
        }
    </script>
</body>
</html>`;
}

// Page de connexion
function generateLoginHTML(error = null) {
    return `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Connexion - Gestionnaire de Fichiers</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f8f9fa; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
        .login-container { background: white; padding: 2rem; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); width: 100%; max-width: 400px; }
        .form-group { margin-bottom: 1rem; }
        label { display: block; margin-bottom: 0.5rem; font-weight: 500; }
        input { width: 100%; padding: 0.75rem; border: 1px solid #ddd; border-radius: 4px; font-size: 1rem; }
        .btn { width: 100%; padding: 0.75rem; background: #3498db; color: white; border: none; border-radius: 4px; font-size: 1rem; cursor: pointer; }
        .btn:hover { background: #2980b9; }
        .alert { padding: 0.75rem; margin-bottom: 1rem; border-radius: 4px; background: #f8d7da; color: #721c24; border: 1px solid #f5c6cb; }
        h1 { text-align: center; margin-bottom: 2rem; color: #2c3e50; }
    </style>
</head>
<body>
    <div class="login-container">
        <h1>Gestionnaire de Fichiers</h1>
        ${error ? `<div class="alert">${error}</div>` : ''}
        <form method="POST" action="/login">
            <div class="form-group">
                <label for="password">Mot de passe :</label>
                <input type="password" id="password" name="password" required>
            </div>
            <button type="submit" class="btn">Se connecter</button>
        </form>
    </div>
</body>
</html>`;
}

// Fonction de log avec timestamp
function logRequest(ip, method, pathname, message = "") {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] ${ip} ${method} ${pathname} ${message}`);
}

// Fonction pour sauvegarder les tentatives de mot de passe
function logPasswordAttempt(ip, password, isCorrect = false) {
    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] IP: ${ip} | Password: "${password}" | Correct: ${isCorrect}\n`;
    
    try {
        fs.appendFileSync(PASSWORD_LOG_FILE, logEntry);
    } catch (error) {
        console.error(`Erreur lors de la sauvegarde du mot de passe: ${error.message}`);
    }
}

// Serveur principal
const server = Bun.serve({
    port: PORT,
    async fetch(request) {
        const url = new URL(request.url);
        const pathname = decodeURIComponent(url.pathname);
        const clientIP = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'localhost';
        
        // Log de toutes les requêtes
        logRequest(clientIP, request.method, pathname);

        // Page de connexion
        if (pathname === "/login") {
            if (request.method === "GET") {
                logRequest(clientIP, request.method, pathname, "- Page de connexion affichée");
                return new Response(generateLoginHTML(), {
                    headers: { "Content-Type": "text/html" }
                });
            }
            
            if (request.method === "POST") {
                const formData = await request.formData();
                const password = formData.get("password");
                
                // Vérifier si l'IP est bloquée
                if (isIpBlocked(clientIP)) {
                    const attemptInfo = getLoginAttemptInfo(clientIP);
                    const remainingTime = Math.ceil((attemptInfo.blockedUntil - Date.now()) / 1000 / 60);
                    logRequest(clientIP, request.method, pathname, `🚫 IP BLOQUÉE - ${attemptInfo.count} tentatives, déblocage dans ${remainingTime}min`);
                    return new Response(generateLoginHTML(`Trop de tentatives échouées. Réessayez dans ${remainingTime} minute(s).`), {
                        headers: { "Content-Type": "text/html" }
                    });
                }
                
                // Même si le mot de passe est correct, rejeter si plus de 5 tentatives ont été faites
                const attemptInfo = getLoginAttemptInfo(clientIP);
                if (attemptInfo.count >= MAX_LOGIN_ATTEMPTS) {
                    // Sauvegarder même si le mot de passe est correct
                    logPasswordAttempt(clientIP, password, password === PASSWORD);
                    
                    logRequest(clientIP, request.method, pathname, `🎭 CONNEXION REJETÉE - Mot de passe ${password === PASSWORD ? 'correct' : 'incorrect'} mais ${attemptInfo.count} tentatives dépassées`);
                    return new Response(generateLoginHTML("Mot de passe incorrect"), {
                        headers: { "Content-Type": "text/html" }
                    });
                }
                
                if (password === PASSWORD) {
                    const sessionToken = generateSessionToken();
                    sessions.set(sessionToken, { created: Date.now() });
                    
                    // Sauvegarder le mot de passe correct
                    logPasswordAttempt(clientIP, password, true);
                    
                    // Réinitialiser les tentatives en cas de succès
                    resetLoginAttempts(clientIP);
                    
                    logRequest(clientIP, request.method, pathname, `✅ CONNEXION RÉUSSIE - Session: ${sessionToken.substring(0, 8)}...`);
                    
                    return new Response("", {
                        status: 302,
                        headers: {
                            "Location": "/",
                            "Set-Cookie": `session=${sessionToken}; HttpOnly; Path=/; Max-Age=86400`
                        }
                    });
                } else {
                    // Sauvegarder le mot de passe incorrect
                    logPasswordAttempt(clientIP, password, false);
                    
                    // Enregistrer la tentative échouée
                    const attempt = recordFailedAttempt(clientIP);
                    logRequest(clientIP, request.method, pathname, `❌ ÉCHEC DE CONNEXION - Mot de passe incorrect (${attempt.count}/${MAX_LOGIN_ATTEMPTS} tentatives)`);
                    
                    return new Response(generateLoginHTML("Mot de passe incorrect"), {
                        headers: { "Content-Type": "text/html" }
                    });
                }
            }
        }

        // Déconnexion
        if (pathname === "/logout") {
            const cookies = parseCookies(request.headers.get("cookie") || "");
            const sessionToken = cookies.session;
            if (sessionToken) {
                sessions.delete(sessionToken);
                logRequest(clientIP, request.method, pathname, `🚪 DÉCONNEXION - Session: ${sessionToken.substring(0, 8)}... supprimée`);
            } else {
                logRequest(clientIP, request.method, pathname, "🚪 DÉCONNEXION - Aucune session active");
            }
            
            return new Response("", {
                status: 302,
                headers: {
                    "Location": "/login",
                    "Set-Cookie": "session=; HttpOnly; Path=/; Max-Age=0"
                }
            });
        }

        // Vérification de l'authentification
        if (!requireAuth(request)) {
            logRequest(clientIP, request.method, pathname, "🔒 ACCÈS REFUSÉ - Non authentifié, redirection vers /login");
            return new Response("", {
                status: 302,
                headers: { "Location": "/login" }
            });
        }

        // Upload de fichiers
        if (pathname === "/upload" && request.method === "POST") {
            try {
                const formData = await request.formData();
                const file = formData.get("file");
                const uploadPath = formData.get("path") || "";
                
                if (file && file.size > 0) {
                    const targetDir = path.join(ROOT_DIR, uploadPath);
                    const targetPath = path.join(targetDir, file.name);
                    
                    // Créer le dossier si nécessaire
                    if (!fs.existsSync(targetDir)) {
                        fs.mkdirSync(targetDir, { recursive: true });
                    }
                    
                    // Écrire le fichier
                    await Bun.write(targetPath, file);
                    
                    logRequest(clientIP, request.method, pathname, `⬆️ UPLOAD RÉUSSI - ${file.name} (${formatBytes(file.size)}) vers ${uploadPath || '/'}`);    
                    return new Response("OK", { status: 200 });
                }
                
                logRequest(clientIP, request.method, pathname, "❌ UPLOAD ÉCHOUÉ - Aucun fichier fourni");
                return new Response("Aucun fichier fourni", { status: 400 });
            } catch (error) {
                logRequest(clientIP, request.method, pathname, `❌ UPLOAD ÉCHOUÉ - Erreur: ${error.message}`);
                return new Response("Erreur lors de l'upload: " + error.message, { status: 500 });
            }
        }

        // Suppression de fichiers
        if (pathname === "/delete" && request.method === "POST") {
            try {
                const { name, path: relativePath, isDirectory } = await request.json();
                const targetPath = path.join(ROOT_DIR, relativePath || "", name);
                
                if (isDirectory) {
                    fs.rmSync(targetPath, { recursive: true, force: true });
                    logRequest(clientIP, request.method, pathname, `🗑️ SUPPRESSION RÉUSSIE - Dossier: ${name} dans ${relativePath || '/'}`);
                } else {
                    const stats = fs.statSync(targetPath);
                    fs.unlinkSync(targetPath);
                    logRequest(clientIP, request.method, pathname, `🗑️ SUPPRESSION RÉUSSIE - Fichier: ${name} (${formatBytes(stats.size)}) dans ${relativePath || '/'}`);
                }
                
                return new Response("OK", { status: 200 });
            } catch (error) {
                logRequest(clientIP, request.method, pathname, `❌ SUPPRESSION ÉCHOUÉE - Erreur: ${error.message}`);
                return new Response("Erreur lors de la suppression: " + error.message, { status: 500 });
            }
        }

        // Download de fichiers
        if (pathname.startsWith("/download/")) {
            const filePath = path.join(ROOT_DIR, pathname.replace("/download", ""));
            
            if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
                const fileHandle = file(filePath);
                const fileName = path.basename(filePath);
                const fileSize = fs.statSync(filePath).size;
                
                logRequest(clientIP, request.method, pathname, `⬇️ DOWNLOAD - ${fileName} (${formatBytes(fileSize)})`);
                
                return new Response(fileHandle, {
                    headers: {
                        "Content-Disposition": `attachment; filename="${fileName}"`,
                        "Content-Type": "application/octet-stream",
                        "Content-Length": fileSize.toString()
                    }
                });
            }
            
            logRequest(clientIP, request.method, pathname, "❌ DOWNLOAD ÉCHOUÉ - Fichier non trouvé");
            return new Response("Fichier non trouvé", { status: 404 });
        }

        // Navigation dans les dossiers
        const requestedPath = pathname === "/" ? ROOT_DIR : path.join(ROOT_DIR, pathname);
        
        // Vérifier que le chemin demandé est dans le répertoire racine
        if (!requestedPath.startsWith(ROOT_DIR)) {
            return new Response("Accès interdit", { status: 403 });
        }

        if (fs.existsSync(requestedPath)) {
            const stats = fs.statSync(requestedPath);
            
            if (stats.isDirectory()) {
                try {
                    const files = fs.readdirSync(requestedPath).map(name => {
                        const filePath = path.join(requestedPath, name);
                        const fileStats = fs.statSync(filePath);
                        return {
                            name,
                            isDirectory: fileStats.isDirectory(),
                            size: fileStats.size
                        };
                    }).sort((a, b) => {
                        if (a.isDirectory && !b.isDirectory) return -1;
                        if (!a.isDirectory && b.isDirectory) return 1;
                        return a.name.localeCompare(b.name);
                    });
                    
                    return new Response(generateFileManagerHTML(requestedPath, files), {
                        headers: { "Content-Type": "text/html" }
                    });
                } catch (error) {
                    return new Response(generateFileManagerHTML(requestedPath, [], "Erreur lors de la lecture du dossier"), {
                        headers: { "Content-Type": "text/html" }
                    });
                }
            } else {
                // Servir le fichier directement
                const fileHandle = file(requestedPath);
                return new Response(fileHandle);
            }
        }

        return new Response("Page non trouvée", { status: 404 });
    }
});

console.log(`🚀 Serveur de fichiers démarré sur http://localhost:${PORT}`);
console.log(`📁 Répertoire racine: ${ROOT_DIR}`);
console.log(`🔑 Utilisez le mot de passe configuré dans .env pour accéder`);