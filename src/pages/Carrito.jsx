import { useEffect, useState } from 'react';
import { Container, Table, Button, Alert, Form, Spinner } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { useCarrito } from '../context/CarritoContext';
import { useProducts } from '../context/ProductsContext';
import { useAuth } from '../context/AuthContext';
import { apiRequest, getEmbeddedItems } from '../services/api';

function Carrito() {
  const { items, cambiarCantidad, quitar, vaciar } = useCarrito();
  const { products, refreshProducts } = useProducts();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [shippingMethods, setShippingMethods] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [paymentId, setPaymentId] = useState('');
  const [shippingId, setShippingId] = useState('');
  const [addressId, setAddressId] = useState('');
  const [order, setOrder] = useState(null);

  const lineas = items.map((item) => {
    const product = products.find((p) => p.id === item.id);
    return product ? { ...item, product } : null;
  }).filter(Boolean);
  const total = lineas.reduce((sum, line) => sum + line.product.price * line.cantidad, 0);
  const selectedShipping = shippingMethods.find((method) => String(method.id) === shippingId);
  const needsAddress = Boolean(selectedShipping?.requiereDireccion);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoadingOptions(true);
    Promise.all([
      apiRequest('/api/metodos-pago'),
      apiRequest('/api/metodos-envio'),
      apiRequest('/api/direcciones/mias'),
    ]).then(([payments, shipping, ownAddresses]) => {
      if (!active) return;
      const paymentList = getEmbeddedItems(payments);
      const shippingList = getEmbeddedItems(shipping);
      setPaymentMethods(paymentList);
      setShippingMethods(shippingList);
      setAddresses(Array.isArray(ownAddresses) ? ownAddresses : getEmbeddedItems(ownAddresses));
      setPaymentId((current) => current || String(paymentList[0]?.id || ''));
      setShippingId((current) => current || String(shippingList[0]?.id || ''));
    }).catch((requestError) => {
      if (active) setError(`No se pudieron cargar las opciones de compra: ${requestError.message}`);
    }).finally(() => { if (active) setLoadingOptions(false); });
    return () => { active = false; };
  }, [user]);

  const addressText = (address) => {
    const comuna = address.comuna?.nombre || '';
    const region = address.comuna?.region?.nombre || '';
    return `${address.calle} ${address.numero}${address.departamento ? `, depto. ${address.departamento}` : ''}, ${comuna}${region ? `, ${region}` : ''}`;
  };

  const finalizarCompra = async (event) => {
    event.preventDefault();
    setError('');
    setOrder(null);
    if (!user) {
      navigate('/login', { state: { from: '/carrito' } });
      return;
    }
    const sinStock = lineas.find((line) => line.cantidad > line.product.stock);
    if (sinStock) {
      setError(`No hay stock suficiente de ${sinStock.product.name} (quedan ${sinStock.product.stock}).`);
      return;
    }
    if (!paymentId || !shippingId || (needsAddress && !addressId)) {
      setError('Selecciona un método de pago y envío. El despacho a domicilio requiere una dirección guardada en tu perfil.');
      return;
    }
    if (needsAddress && !addresses.some((address) => String(address.id) === addressId)) {
      setError('La dirección seleccionada ya no está disponible. Actualiza tus direcciones en el perfil.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiRequest('/api/ventas', {
        method: 'POST',
        body: {
          metodoPagoId: Number(paymentId),
          metodoEnvioId: Number(shippingId),
          direccionId: needsAddress ? Number(addressId) : null,
          items: lineas.map(({ product, cantidad }) => ({ productoId: product.id, cantidad })),
        },
      });
      setOrder(created);
      vaciar();
      await refreshProducts();
    } catch (requestError) {
      setError(requestError.message.toLowerCase().includes('stock')
        ? `No se pudo completar la compra por falta de stock. ${requestError.message}`
        : requestError.message);
      refreshProducts();
    } finally {
      setSubmitting(false);
    }
  };

  if (order) {
    return <Container className="my-5" style={{ maxWidth: 760 }}>
      <Alert variant="success">
        <Alert.Heading>Pedido registrado</Alert.Heading>
        <p>El pedido #{order.id} quedó en estado <strong>{order.estado || 'PENDIENTE'}</strong>. Total registrado por el backend: ${Number(order.total || 0).toLocaleString('es-CL')}.</p>
        <p className="mb-0">El pedido fue registrado, pero Webpay y Mercado Pago todavía no cobran mediante una pasarela real.</p>
      </Alert>
      <Button as={Link} to="/products">Volver al catálogo</Button>
    </Container>;
  }

  if (lineas.length === 0) {
    return <Container className="my-5 text-center">
      <h1>Carrito</h1><p className="fs-5">Tu carrito está vacío.</p>
      <Button as={Link} to="/products" variant="primary">Ver catálogo</Button>
    </Container>;
  }

  return <Container className="my-5">
    <h1 className="mb-4">Carrito</h1>
    {error && <Alert variant="warning" onClose={() => setError('')} dismissible>{error}</Alert>}
    <Table responsive className="align-middle">
      <thead><tr><th>Carta</th><th>Precio</th><th>Cantidad</th><th>Subtotal</th><th /></tr></thead>
      <tbody>{lineas.map(({ product, cantidad }) => <tr key={product.id}>
        <td><img src={product.image} alt={product.name} style={{ height: '80px' }} className="me-3 rounded" />{product.name}</td>
        <td>${product.price.toLocaleString('es-CL')}</td>
        <td><div className="d-flex align-items-center gap-2">
          <Button size="sm" variant="outline-secondary" disabled={cantidad <= 1} onClick={() => cambiarCantidad(product.id, cantidad - 1)} aria-label="Disminuir cantidad">-</Button>
          <span>{cantidad}</span>
          <Button size="sm" variant="outline-secondary" disabled={cantidad >= product.stock} onClick={() => cambiarCantidad(product.id, cantidad + 1)} aria-label="Aumentar cantidad">+</Button>
          <small className="text-muted">Stock: {product.stock}</small>
        </div></td>
        <td>${(product.price * cantidad).toLocaleString('es-CL')}</td>
        <td><Button size="sm" variant="outline-danger" onClick={() => quitar(product.id)}>Quitar</Button></td>
      </tr>)}</tbody>
    </Table>

    <div className="d-flex flex-column flex-lg-row justify-content-between gap-4 mt-4">
      <Button variant="outline-secondary" className="align-self-start" onClick={vaciar}>Vaciar carrito</Button>
      <Form onSubmit={finalizarCompra} className="w-100" style={{ maxWidth: 520 }}>
        <h3 className="mb-3">Total estimado: ${total.toLocaleString('es-CL')}</h3>
        {!user && <Alert variant="info">Inicia sesión para registrar tu pedido.</Alert>}
        {user && <>
          {loadingOptions ? <div className="mb-3"><Spinner size="sm" /> Cargando métodos y direcciones…</div> : <>
            <Form.Group className="mb-3"><Form.Label>Método de pago</Form.Label>
              <Form.Select value={paymentId} onChange={(e) => setPaymentId(e.target.value)} required>
                <option value="">Selecciona…</option>{paymentMethods.map((method) => <option key={method.id} value={method.id}>{method.nombre}</option>)}
              </Form.Select>
              <Form.Text>El pedido se registra como pendiente. Esta selección no realiza un cobro automático.</Form.Text>
            </Form.Group>
            <Form.Group className="mb-3"><Form.Label>Método de envío</Form.Label>
              <Form.Select value={shippingId} onChange={(e) => setShippingId(e.target.value)} required>
                <option value="">Selecciona…</option>{shippingMethods.map((method) => <option key={method.id} value={method.id}>{method.nombre} — ${Number(method.costo || 0).toLocaleString('es-CL')}</option>)}
              </Form.Select>
            </Form.Group>
            {needsAddress && <Form.Group className="mb-3"><Form.Label>Dirección de despacho</Form.Label>
              {addresses.length ? <Form.Select value={addressId} onChange={(e) => setAddressId(e.target.value)} required>
                <option value="">Selecciona tu dirección…</option>{addresses.map((address) => <option key={address.id} value={address.id}>{addressText(address)}</option>)}
              </Form.Select> : <Alert variant="info" className="py-2">No tienes direcciones guardadas. Agrégala en <Link to="/perfil">Mi perfil</Link>.</Alert>}
            </Form.Group>}
          </>}
        </>}
        <div className="text-end"><Button variant="success" type="submit" disabled={submitting || loadingOptions || !user}>
          {submitting ? <><Spinner size="sm" className="me-2" />Registrando…</> : 'Registrar pedido'}
        </Button></div>
      </Form>
    </div>
  </Container>;
}

export default Carrito;
