# SwamperTCG

Tienda web de cartas Pokémon desarrollada con React y Vite. El frontend consume una API REST desplegada en Render, que utiliza Neon como base de datos.

## Enlaces

- **Tienda:** [https://swamper-tcg-v2.vercel.app/](https://swamper-tcg-react-v2.vercel.app/)
- **API:** https://swampertcg-backend-1.onrender.com
- **Documentación de la API:** https://swampertcg-backend-1.onrender.com/swagger-ui/index.html

## Funcionalidades

- Catálogo de productos cargado desde el backend, con precio y stock disponibles.
- Registro e inicio de sesión con JWT y control de acceso según el rol.
- Carrito de compras y registro de pedidos mediante la API.
- Gestión de direcciones de despacho asociadas al usuario autenticado.
- Panel de administración para productos, categorías, imágenes por URL y estados de pedidos.
- Diseño adaptable a pantallas de escritorio y móviles.

## Tecnologías

- React
- Vite
- React Bootstrap
- React Router
- API REST con autenticación JWT

## Ejecutar en local

Se requiere Node.js y npm. Desde la carpeta del proyecto, instala las dependencias:

```bash
npm install
```

La API de producción se usa por defecto. Para configurar otra dirección, crea un archivo `.env.local` junto a `package.json`:

```env
VITE_API_URL=https://swampertcg-backend-1.onrender.com
```

Inicia el servidor de desarrollo:

```bash
npm run dev
```

Compila para producción:

```bash
npm run build
```

## Configuración CORS

El backend debe permitir los orígenes desde donde se usa el frontend. En Render, configura `CORS_ORIGINS` con el dominio de Vercel y el origen local:

```text
https://swamper-tcg-v2.vercel.app,http://localhost:5173
```

Si ya existen otros orígenes autorizados, consérvalos al actualizar esta variable.

## Consideraciones

- El catálogo muestra los productos que estén registrados en la base de datos. Actualmente la API devuelve Darkrai; las demás cartas deben cargarse en el backend para que aparezcan.
- Las imágenes se referencian mediante URLs públicas. El backend no almacena archivos de imagen.
- Webpay y Mercado Pago aparecen como métodos de pago, pero todavía no procesan cobros reales.
- El plan gratuito de Render puede demorar en responder después de un período sin actividad.
- No agregues claves, contraseñas ni secretos del backend al frontend ni a variables `VITE_`.

## Integrantes

- Harold Morales
- Fabricio Canova
- Alonso Fuentes
