import { useState } from 'react';
import { Container, Table, Button, Alert } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { useCarrito } from '../context/CarritoContext';
import { useProducts } from '../context/ProductsContext';
import { useAuth } from '../context/AuthContext';

function Carrito() {
  const { items, cambiarCantidad, quitar, vaciar } = useCarrito();
  const { products } = useProducts();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const lineas = items
    .map((item) => {
      const product = products.find((p) => p.id === item.id);
      return product ? { ...item, product } : null;
    })
    .filter(Boolean);

  const total = lineas.reduce((sum, line) => sum + line.product.price * line.cantidad, 0);

  const finalizarCompra = () => {
    if (!user) {
      navigate('/login', { state: { from: '/carrito' } });
      return;
    }

    const sinStock = lineas.find((line) => line.cantidad > line.product.stock);
    if (sinStock) {
      setError(`No hay stock suficiente de ${sinStock.product.name} (quedan ${sinStock.product.stock}).`);
      return;
    }

    setError('El backend todavía no tiene un endpoint POST para registrar ventas. El pedido no se envió y el stock no se modificó.');
  };

  if (lineas.length === 0) {
    return (
      <Container className="my-5 text-center">
        <h1>Carrito</h1>
        <p className="fs-5">Tu carrito está vacío.</p>
        <Button as={Link} to="/products" variant="primary">Ver catálogo</Button>
      </Container>
    );
  }

  return (
    <Container className="my-5">
      <h1 className="mb-4">Carrito</h1>
      {error && <Alert variant="warning">{error}</Alert>}
      <Table responsive className="align-middle">
        <thead>
          <tr>
            <th>Carta</th>
            <th>Precio</th>
            <th>Cantidad</th>
            <th>Subtotal</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {lineas.map(({ product, cantidad }) => (
            <tr key={product.id}>
              <td>
                <img src={product.image} alt={product.name} style={{ height: '80px' }} className="me-3 rounded" />
                {product.name}
              </td>
              <td>${product.price.toLocaleString('es-CL')}</td>
              <td>
                <div className="d-flex align-items-center gap-2">
                  <Button size="sm" variant="outline-secondary" disabled={cantidad <= 1}
                    onClick={() => cambiarCantidad(product.id, cantidad - 1)} aria-label="Disminuir cantidad">-</Button>
                  <span>{cantidad}</span>
                  <Button size="sm" variant="outline-secondary" disabled={cantidad >= product.stock}
                    onClick={() => cambiarCantidad(product.id, cantidad + 1)} aria-label="Aumentar cantidad">+</Button>
                </div>
              </td>
              <td>${(product.price * cantidad).toLocaleString('es-CL')}</td>
              <td><Button size="sm" variant="outline-danger" onClick={() => quitar(product.id)}>Quitar</Button></td>
            </tr>
          ))}
        </tbody>
      </Table>

      <div className="d-flex justify-content-between align-items-center mt-4">
        <Button variant="outline-secondary" onClick={vaciar}>Vaciar carrito</Button>
        <div className="text-end">
          <h3 className="mb-2">Total: ${total.toLocaleString('es-CL')}</h3>
          <Button variant="success" onClick={finalizarCompra}>Finalizar compra</Button>
        </div>
      </div>
    </Container>
  );
}

export default Carrito;
