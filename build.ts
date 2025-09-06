// build.ts - Sin dependencias externas
import { $ } from 'bun';
import { existsSync, mkdirSync } from 'fs';
import { dirname, relative, resolve } from 'path';

// Configuración
const config = {
  tsInput: './app/ts',
  jsOutput: './pages/js',
  tailwindInput: './pages/css/main.css',
  tailwindOutput: './pages/css/output.css',
  isWatch: process.argv.includes('--watch')
};

// Función para encontrar archivos TypeScript recursivamente
async function findTypeScriptFiles(dir: string): Promise<string[]> {
  const files: string[] = [];
  
  async function scanDirectory(currentDir: string) {
    try {
      const entries = await Bun.$`ls -p ${currentDir}`.text();
      const items = entries.trim().split('\n').filter(item => item !== '');

      for (const item of items) {
        const fullPath = resolve(currentDir, item);
        
        if (item.endsWith('/')) {
          // Es un directorio, escanear recursivamente
          const dirName = item.replace('/', '');
          await scanDirectory(resolve(currentDir, dirName));
        } else if (item.endsWith('.ts')) {
          // Es un archivo TypeScript
          files.push(fullPath);
        }
      }
    } catch (error) {
      console.log(`📂 Escaneando: ${currentDir}`);
    }
  }

  await scanDirectory(dir);
  return files;
}

// Función para compilar TypeScript
async function buildTypeScript() {
  console.log('🔨 Compilando TypeScript...');
  
  try {
    // Encontrar todos los archivos TypeScript usando Bun nativo
    const tsFiles = await findTypeScriptFiles(config.tsInput);
    
    if (tsFiles.length === 0) {
      console.log('ℹ️ No se encontraron archivos TypeScript en app/ts/');
      return;
    }

    for (const tsFile of tsFiles) {
      const relativePath = relative(config.tsInput, tsFile);
      const outputPath = resolve(config.jsOutput, relativePath).replace('.ts', '.js');
      const outputDir = dirname(outputPath);
      
      // Crear directorio si no existe
      if (!existsSync(outputDir)) {
        mkdirSync(outputDir, { recursive: true });
        console.log(`📁 Creando directorio: ${outputDir}`);
      }
      
      // Compilar TypeScript con Bun
      const result = await Bun.build({
        entrypoints: [tsFile],
        outdir: outputDir,
        target: 'browser',
        sourcemap: config.isWatch ? 'inline' : 'none',
        minify: !config.isWatch
      });
      
      if (result.success) {
        console.log(`✅ Compilado: ${tsFile} -> ${outputPath}`);
      } else {
        console.error(`❌ Error compilando ${tsFile}:`, result.logs);
      }
    }
    
    console.log('🎉 TypeScript compilado exitosamente!');
  } catch (error) {
    console.error('❌ Error compilando TypeScript:', error);
    process.exit(1);
  }
}

// Función para construir Tailwind CSS
async function buildTailwind() {
  console.log('🎨 Construyendo Tailwind CSS...');
  
  try {
    const args = [
      '-i', config.tailwindInput,
      '-o', config.tailwindOutput
    ];
    
    if (!config.isWatch) {
      args.push('--minify');
    } else {
      args.push('--watch');
    }
    
    // Ejecutar Tailwind CSS
    const tailwindProcess = $`bunx tailwindcss ${args}`;
    
    if (config.isWatch) {
      console.log('👀 Tailwind CSS en modo watch...');
      // En modo watch, mantener el proceso vivo
      await tailwindProcess;
    } else {
      await tailwindProcess.quiet();
      console.log('✅ Tailwind CSS construido exitosamente!');
    }
  } catch (error) {
    console.error('❌ Error construyendo Tailwind CSS:', error);
    process.exit(1);
  }
}

// Función principal
async function main() {
  console.log('🚀 Iniciando proceso de build...');
  
  // Crear directorios de salida si no existen
  if (!existsSync(config.jsOutput)) {
    mkdirSync(config.jsOutput, { recursive: true });
  }
  if (!existsSync(dirname(config.tailwindOutput))) {
    mkdirSync(dirname(config.tailwindOutput), { recursive: true });
  }
  
  if (config.isWatch) {
    console.log('🔍 Modo watch activado');
    
    // En modo watch, ejecutar ambos procesos en paralelo
    await Promise.all([
      buildTypeScript(),
      buildTailwind()
    ]);
  } else {
    // En modo build, ejecutar secuencialmente
    await buildTypeScript();
    await buildTailwind();
  }
}

// Ejecutar
main().catch(console.error);