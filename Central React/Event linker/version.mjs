import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';

const folder = fileURLToPath(new URL('.', import.meta.url));
const scriptName = 'Link-Events-ESPN-React.user.js';
const archiveFolder = join(folder, 'versions');
const stableURL = 'https://raw.githubusercontent.com/Nox1do/rover-central-mods/main/' +
    'Central%20React/Event%20linker/' + scriptName;
const versionPattern = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;

function readScript(path) {
    const source = readFileSync(path, 'utf8');
    new Script(source, { filename: path });
    const header = source.match(/^\/\/ ==UserScript==\r?\n([\s\S]*?)^\/\/ ==\/UserScript==$/m)?.[1];
    if (!header) throw new Error('Falta la cabecera de Tampermonkey en ' + path);

    const versions = [...header.matchAll(/^\/\/ @version[ \t]+(\S+)[ \t]*$/gm)];
    const version = versions[0]?.[1];
    if (versions.length !== 1 || !versionPattern.test(version)) {
        throw new Error('Se requiere una sola @version con formato mayor.menor.parche en ' + path);
    }
    return { source, version, header };
}

function compareVersions(first, second) {
    const left = first.split('.').map(BigInt);
    const right = second.split('.').map(BigInt);
    const position = left.findIndex((part, index) => part !== right[index]);
    if (position === -1) return 0;
    return left[position] > right[position] ? 1 : -1;
}

function assertChangelog(changelog, version) {
    const heading = '## ' + version;
    if (changelog.split(/\r?\n/).filter(line => line.trim() === heading).length !== 1) {
        throw new Error('Añade una sola entrada de ' + version + ' en CHANGELOG.md.');
    }
}

function archiveSource(script) {
    const updates = [...script.header.matchAll(/^\/\/ @updateURL[ \t]+(\S+)[ \t]*$/gm)];
    const downloads = [...script.header.matchAll(/^\/\/ @downloadURL[ \t]+(\S+)[ \t]*$/gm)];
    if (updates.length !== 1 || downloads.length !== 1 ||
        updates[0][1] !== stableURL || downloads[0][1] !== stableURL) {
        throw new Error('Revisa @updateURL y @downloadURL del script vigente.');
    }

    const pinnedHeader = script.header
        .replace(/^\/\/ @updateURL[ \t]+[^\r\n]+\r?\n/m, '')
        .replace(/^(\/\/ @downloadURL[ \t]+)[^\r\n]+/m, '$1none');
    return script.source.replace(script.header, () => pinnedHeader);
}

function validateArchives(changelog) {
    if (!existsSync(archiveFolder)) return [];
    const versions = readdirSync(archiveFolder, { withFileTypes: true })
        .filter(entry => entry.isDirectory() && versionPattern.test(entry.name))
        .map(entry => entry.name)
        .sort(compareVersions);

    for (const version of versions) {
        const script = readScript(join(archiveFolder, version, scriptName));
        const downloads = [...script.header.matchAll(/^\/\/ @downloadURL[ \t]+(\S+)[ \t]*$/gm)];
        if (script.version !== version || downloads.length !== 1 || downloads[0][1] !== 'none' ||
            /^\/\/ @updateURL\b/m.test(script.header)) {
            throw new Error('Revisa la versión y los metadatos de la copia ' + version + '.');
        }
        assertChangelog(changelog, version);
    }
    return versions;
}

function main(args) {
    const [command = 'check'] = args;
    if (args.length > 1 || !['check', 'archive'].includes(command)) {
        throw new Error('Uso: node version.mjs [check|archive]');
    }
    const script = readScript(join(folder, scriptName));
    const changelog = readFileSync(join(folder, 'CHANGELOG.md'), 'utf8');
    const pinned = archiveSource(script);
    const versions = validateArchives(changelog);
    const latest = versions.at(-1);
    const destinationFolder = join(archiveFolder, script.version);
    const destination = join(destinationFolder, scriptName);
    assertChangelog(changelog, script.version);

    if (command === 'archive') {
        if (latest && compareVersions(script.version, latest) <= 0) {
            throw new Error('La nueva versión debe ser mayor que ' + latest + '.');
        }
        mkdirSync(destinationFolder, { recursive: true });
        writeFileSync(destination, pinned, { flag: 'wx' });
        console.log('Archivada la versión ' + script.version + '.');
        return;
    }

    if (latest !== script.version || readFileSync(destination, 'utf8') !== pinned) {
        throw new Error('El script vigente debe coincidir con su última copia en versions/.');
    }
    console.log('Verificada la versión ' + script.version + ' y su historial.');
}

try {
    main(process.argv.slice(2));
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
