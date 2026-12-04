# DentArt · Frontend de clínica dental

Interfaz académica para SIS 306. Usa HTML, CSS y JavaScript sin dependencias, con el [backend NestJS y Oracle](https://github.com/bspoloo/clinic-backend). Contrato revisado en el commit `939e165`.

## Arranque local

1. Levanta el backend según su README y configura Oracle con datos ficticios.
2. Define `FRONTEND_API_URL=http://localhost:5173` en el entorno del backend antes de arrancarlo.
3. Ajusta `config.js` si el backend utiliza otra URL. Conserva el prefijo `/api/v1`.
4. Desde este directorio ejecuta `python3 -m http.server 5173 --bind 127.0.0.1`.
5. Abre [http://localhost:5173](http://localhost:5173) e inicia sesión con una cuenta de prueba creada en el backend.

## Módulos

- Recepción: alta y búsqueda de pacientes, agenda, cambio de estado y emisión de facturas con servicios y productos.
- Odontología: consulta de agenda y registro de cita atendida.
- Farmacia: consulta y ajuste de stock.
- Administración: todos los módulos anteriores, anulación de facturas y reporte financiero por fechas.

La sesión se mantiene en memoria durante la navegación. El menú refleja el rol devuelto por `POST /auth/login`. El backend revisado devuelve nombre de usuario, rol e identificador, sin token de sesión. La autorización efectiva, incluida la anulación de facturas y el acceso a citas por odontólogo, requiere controles del lado servidor. Antes de usar datos reales, también debe retirarse del backend el registro de contraseñas y hashes durante el login.

## GitHub

El código de este repositorio es independiente del backend. Para publicarlo con GitHub CLI, autentícate primero y ejecuta desde la raíz del proyecto:

```sh
git init -b main
git add .
git commit -m "Implementar frontend de clínica dental"
gh repo create clinic-frontend --private --source=. --remote=origin --push
```

`npm run check` verifica la sintaxis de JavaScript.
