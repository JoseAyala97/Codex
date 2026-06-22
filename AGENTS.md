# Guia del repositorio

## Estructura del proyecto y organizacion de modulos

AI Radar es actualmente un proyecto inicial minimo que contiene `README.md` y
`.gitignore`. No asumas que los componentes planeados ya existen.

A medida que crezca la implementacion, manten la logica reutilizable del
dominio separada de las capas de entrega:

- `src/`: modulos JavaScript del dominio y codigo compartido.
- `cli/`: comandos expuestos mediante la CLI planeada `airadar`.
- `api/`: Vercel Functions cuando se requieran endpoints HTTP.
- `public/`: HTML, CSS, JavaScript y recursos estaticos del dashboard.
- `scripts/`: herramientas ejecutables para consultar o mantener snapshots.
- `skills/`: skills versionables que automatizan flujos de AI Radar.
- `test/`: pruebas automatizadas que reflejen los nombres de los modulos.
- `data/` y `snapshots/`: fixtures locales y resultados reproducibles.

Prefiere fixtures locales y contratos estables antes de agregar servicios
externos.

## Comandos de compilacion, pruebas y desarrollo

Antes de documentar o ejecutar un comando, verifica que este definido en
`package.json` u otra configuracion versionada.

Comandos disponibles:

- `npm test`: ejecuta pruebas Node de contrato/API y pruebas Python de scripts.
- `python scripts/query-signals.py --date YYYY-MM-DD --count N --order original`:
  devuelve senales de un snapshot diario como JSON.
- `python scripts/sync-sources.py --output config/sources.json`: sincroniza
  fuentes activas desde Notion cuando existen `NOTION_API_KEY` y
  `NOTION_DATABASE_ID`; si no, escribe un cache parseable con fallback
  explicito.
- `python -m unittest discover -s test -p "test_*.py" -v`: ejecuta las pruebas
  de scripts Python.

La herramienta prevista es Node.js. Cuando se agreguen scripts, expone comandos
predecibles como:

- `npm run dev`: inicia el dashboard o servidor de desarrollo local.
- `npm run lint`: verifica el estilo del codigo.
- `npx playwright test`: ejecuta pruebas de navegador cuando exista una UI.

Actualiza esta guia cuando haya nuevos comandos disponibles.

## Estilo de codigo y convenciones de nombres

Usa JavaScript, HTML y CSS sin frameworks, salvo que el repositorio adopte
explicitamente otra tecnologia. Usa indentacion de dos espacios, punto y coma e
identificadores descriptivos en ingles. Nombra modulos y archivos en minusculas
con kebab-case, por ejemplo `rank-signals.js`. Manten los modulos del dominio
pequenos, reutilizables e independientes de la UI y la infraestructura.

Nunca confirmes secretos, reportes generados, bases de datos, grabaciones ni
archivos `.env`; estan excluidos mediante `.gitignore`.

## Lineamientos de pruebas

Usa `node:test` para el comportamiento del dominio y Playwright para los flujos
de usuario. Nombra las pruebas segun el modulo o funcionalidad evaluada, como
`test/rank-signals.test.js`. Cubre casos limite de ranking, normalizacion,
deduplicacion y contratos de datos mediante fixtures deterministas.

## Lineamientos para commits y pull requests

Sigue el estilo Conventional Commits existente: `docs:`, `chore:`, `feat:`,
`fix:` y `test:`, seguido de un resumen imperativo y conciso.

Los pull requests deben explicar el problema, la implementacion y la
verificacion realizada. Enlaza issues relevantes e incluye capturas o
grabaciones para cambios visibles del dashboard. Manten cada pull request
enfocado y actualiza la documentacion cuando cambien el comportamiento, los
comandos o la arquitectura.

## Instrucciones especificas para agentes

Distingue la vision del producto del estado actual del repositorio. No inventes
archivos, comandos, servicios ni integraciones. Registra decisiones tecnicas
importantes y conserva evidencia de validaciones que afecten el ranking o la
confiabilidad de las senales.
