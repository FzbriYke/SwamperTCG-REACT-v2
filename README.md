# SwamperTCG

Tienda web de cartas Pokémon desarrollada con React y Vite. El frontend consume una API REST desplegada en Render, conectada a una base de datos Neon.

## Enlaces

- **Tienda:** [swamper-tcg-react-v2.vercel.app](https://swamper-tcg-react-v2.vercel.app/)
- **API:** [swampertcg-backend-1.onrender.com](https://swampertcg-backend-1.onrender.com)
- **Documentación de la API:** [Swagger UI](https://swampertcg-backend-1.onrender.com/swagger-ui/index.html)
- **Repositorio:** [SwamperTCG-REACT-v2](https://github.com/FzbriYke/SwamperTCG-REACT-v2)

## Funcionalidades

### Catálogo y compras

- Catálogo de cartas cargado desde el backend, con precio e inventario.
- Búsqueda de cartas y vista de detalles del producto.
- Carrito de compras y registro de pedidos mediante la API.
- Selección de métodos de pago y despacho.

### Cuenta y perfil

- Registro e inicio de sesión con autenticación JWT.
- Acceso protegido según el rol del usuario.
- Validaciones en los formularios, incluido el correo electrónico.
- Administración de direcciones de despacho.
- Historial de compras con estado de cada pedido.
- Ventana con el resumen de una compra: fecha, total, dirección y métodos de pago y envío.

### Mazos

- Creación, edición y eliminación de mazos personales.
- Agregar cartas existentes en el catálogo, cambiar cantidades o quitarlas.
- Vista de cada mazo como un álbum, con imágenes, cantidades y espacios disponibles.
- Si se agrega nuevamente una carta que ya está en el mazo, el backend suma la cantidad.
- El cambio de cantidad reemplaza el valor anterior.
- Cada usuario puede gestionar únicamente sus propios mazos.
- Crear o modificar un mazo no descuenta stock.

### Administración

- Gestión de productos, categorías e imágenes mediante URL.
- Revisión de inventario y actualización del estado de pedidos.
- Acceso restringido al rol administrador.

## Tecnologías

- React
- Vite
- React Bootstrap
- React Router
- React Bootstrap Icons
- API REST con autenticación JWT
- Render y Neon para el backend y la base de datos

## Ejecutar en local

Se requiere Node.js y npm. Clona el repositorio, instala las dependencias y ejecuta el servidor:

```bash
git clone https://github.com/FzbriYke/SwamperTCG-REACT-v2.git
cd SwamperTCG-REACT-v2
npm install
npm run dev
