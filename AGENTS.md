# DentArt

Frontend de la clínica dental para el proyecto final de SIS 306.
Usa HTML, CSS y JavaScript sin dependencias. El backend NestJS con Oracle
está en https://github.com/bspoloo/clinic-backend. El contrato inicial se
revisó en el commit 939e165.

## Desarrollo local
- Ejecuta `npm run check` para verificar la sintaxis.
- Sirve la carpeta con `python3 -m http.server 5173 --bind 127.0.0.1`.
- La API se configura en `config.js`. Por defecto usa
  `http://localhost:5001/api/v1`. El backend debe permitir el origen
  `http://localhost:5173` mediante `FRONTEND_API_URL`.

## Estado
- Hay pantallas para login, pacientes, agenda, inventario, facturación y finanzas.
- Se verificó la sintaxis. Está pendiente probar el recorrido en el navegador
  con NestJS y Oracle levantados, usando datos ficticios.
- El login devuelve usuario y rol. El menú usa ese rol para mostrar los módulos.
  La autorización de operaciones debe aplicarse en el servidor.
- Usa el README para el arranque y para publicar el frontend en GitHub.
  Mantén credenciales y datos de pacientes fuera del repositorio.
