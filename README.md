# SwamperTCG React

Frontend React + Vite conectado al backend publicado en Render.

## Configuración

La API por defecto es `https://swampertcg-backend.onrender.com`. Si necesitas cambiarla, crea `.env.local` junto a `package.json`:

```env
VITE_API_URL=https://swampertcg-backend.onrender.com
```

Para ejecutar en local:

```bash
npm install
npm run dev
```

## Integración disponible

- Registro e inicio de sesión con `POST /api/auth/register` y `POST /api/auth/login`.
- El token JWT se guarda en el navegador y se envía como `Authorization: Bearer <token>`.
- Catálogo desde `GET /api/productos`, incluyendo respuestas HATEOAS.
- Administración de productos y usuarios mediante los endpoints protegidos del backend.

## Configuración CORS en Render

En las variables de entorno del backend, configura `CORS_ORIGINS` con los orígenes autorizados separados por coma. Incluye el dominio de Vercel y el origen local:

```text
https://swamper-tcg-react-v2.vercel.app,http://localhost:5173
```

Conserva otros orígenes que ya uses al actualizar esa variable.

## Limitaciones del backend actual

- El modelo publicado de productos no incluye un campo de imagen; el frontend conserva las imágenes locales del catálogo cuando encuentra coincidencia.
- El backend no publica un endpoint POST para crear ventas. El carrito sigue funcionando en el navegador, pero finalizar compra no registra la orden ni descuenta stock.
## Sitio desplegado en Vercel

https://swamper-tcg-react-v2.vercel.app/

## Integrantes

- Harold Morales
- Fabricio Canova
- Alonso Fuentes
