import { execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const outputDir = path.join(projectRoot, 'public', 'assets', 'blender');
const pythonScript = path.join(__dirname, 'generate_assets.py');

let blenderCmd = 'blender';

if (process.platform === 'win32' || process.env.WSL_DISTRO_NAME) {
    // Look for the portable Blender in common user-writable locations
    const possiblePaths = [
        '/mnt/c/Users/55124152/BlenderPortable/blender.exe',
        '/mnt/d/BlenderPortable/blender.exe',
        '/mnt/c/Users/55124152/Downloads/blender-4.2.1-windows-x64/blender.exe', // If extracted directly
        // Fallback to standard installer paths just in case
        '/mnt/c/Program Files/Blender Foundation/Blender 4.5/blender.exe',
        '/mnt/c/Program Files/Blender Foundation/Blender 4.2/blender.exe'
    ];

    let found = false;
    for (const p of possiblePaths) {
        if (fs.existsSync(p)) {
            blenderCmd = `"${p}"`;
            found = true;
            break;
        }
    }

    if (!found) {
        console.warn("⚠️ Could not find a portable Blender.exe automatically. Please check the path in the script.");
    }
}

const command = `${blenderCmd} -b -P "${pythonScript}" -- "${outputDir}"`;

console.log(`Executing: ${command}\n`);

try {
    execSync(command, { stdio: 'inherit' });
    console.log('\n✅ Asset generation successful.');
} catch (error) {
    console.error('\n❌ Asset generation failed.');
    process.exit(1);
}