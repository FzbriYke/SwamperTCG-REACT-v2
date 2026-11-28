import { useEffect, useState } from 'react';
import { Container, Button, Card, Row, Col, Table, Form, Badge, Tabs, Tab, Alert, Spinner } from 'react-bootstrap';
import { Plus, Dash, Pencil, Trash } from 'react-bootstrap-icons';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductsContext';
import ProductFormModal from '../components/organisms/ProductFormModal';
import { apiRequest, getEmbeddedItems } from '../services/api';

const LOW_STOCK = 2;

const normalize = (text) =>
  text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const stockBadge = (stock) => {
  if (stock === undefined) return <Badge bg="secondary">Sin datos</Badge>;
  if (stock === 0) return <Badge bg="danger">Agotado</Badge>;
  if (stock <= LOW_STOCK) return <Badge bg="warning" text="dark">Stock bajo</Badge>;
  return <Badge bg="success">Disponible</Badge>;
};

function Admin() {
  const { user, logout } = useAuth();
  const { products, loading, error, addProduct, updateProduct, deleteProduct, adjustStock } =
    useProducts();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [users, setUsers] = useState([]);
  const [usersError, setUsersError] = useState('');
  const [actionError, setActionError] = useState('');
  const [categories, setCategories] = useState([]);
  const [images, setImages] = useState([]);
  const [relations, setRelations] = useState([]);
  const [sales, setSales] = useState([]);
  const [categoryName, setCategoryName] = useState('');
  const [imageForm, setImageForm] = useState({ productoId: '', url: '', orden: '0' });
  const [relationForm, setRelationForm] = useState({ productoId: '', categoriaId: '' });
  const [adminDataError, setAdminDataError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest('/api/usuarios')
      .then((response) => {
        if (active) setUsers(getEmbeddedItems(response));
      })
      .catch((requestError) => {
        if (active) setUsersError(requestError.message);
      });
    Promise.allSettled([
      apiRequest('/api/categorias'), apiRequest('/api/imagenes'),
      apiRequest('/api/producto-categorias'), apiRequest('/api/ventas'),
    ]).then((results) => {
      if (!active) return;
      const [cats, imgs, rels, orders] = results;
      if (cats.status === 'fulfilled') setCategories(getEmbeddedItems(cats.value));
      if (imgs.status === 'fulfilled') setImages(getEmbeddedItems(imgs.value));
      if (rels.status === 'fulfilled') setRelations(getEmbeddedItems(rels.value));
      if (orders.status === 'fulfilled') setSales(getEmbeddedItems(orders.value));
      const failed = results.filter((result) => result.status === 'rejected');
      if (failed.length) setAdminDataError(`Algunas secciones no pudieron cargarse: ${failed.map((r) => r.reason.message).join(' · ')}`);
    });
    return () => { active = false; };
  }, []);

  const reportAction = async (action) => {
    setActionError('');
    try { await action(); }
    catch (requestError) { setActionError(requestError.message); }
  };

  const saveCategory = async (event) => {
    event.preventDefault();
    await reportAction(async () => {
      const created = await apiRequest('/api/categorias', { method: 'POST', body: { nombre: categoryName.trim() } });
      setCategories((items) => [...items, created]); setCategoryName('');
    });
  };
  const editCategory = async (category) => {
    const nombre = window.prompt('Nombre de la categoría:', category.nombre);
    if (!nombre?.trim()) return;
    await reportAction(async () => {
      const updated = await apiRequest(`/api/categorias/${category.id}`, { method: 'PUT', body: { nombre: nombre.trim() } });
      setCategories((items) => items.map((item) => item.id === category.id ? updated : item));
    });
  };
  const deleteCategory = async (category) => {
    if (!window.confirm(`¿Eliminar la categoría “${category.nombre}”?`)) return;
    await reportAction(async () => {
      await apiRequest(`/api/categorias/${category.id}`, { method: 'DELETE' });
      setCategories((items) => items.filter((item) => item.id !== category.id));
    });
  };
  const saveImage = async (event) => {
    event.preventDefault();
    await reportAction(async () => {
      const created = await apiRequest('/api/imagenes', {
        method: 'POST', body: { url: imageForm.url.trim(), orden: Number(imageForm.orden), producto: { id: Number(imageForm.productoId) } },
      });
      setImages((items) => [...items, created]); setImageForm({ productoId: '', url: '', orden: '0' });
      await refreshProducts();
    });
  };
  const editImage = async (image) => {
    const url = window.prompt('URL pública de la imagen:', image.url);
    if (!url?.trim()) return;
    await reportAction(async () => {
      const updated = await apiRequest(`/api/imagenes/${image.id}`, { method: 'PUT', body: { url: url.trim(), orden: image.orden || 0, producto: { id: image.producto?.id } } });
      setImages((items) => items.map((item) => item.id === image.id ? updated : item));
      await refreshProducts();
    });
  };
  const deleteImage = async (image) => {
    if (!window.confirm('¿Eliminar esta referencia de imagen?')) return;
    await reportAction(async () => {
      await apiRequest(`/api/imagenes/${image.id}`, { method: 'DELETE' });
      setImages((items) => items.filter((item) => item.id !== image.id)); await refreshProducts();
    });
  };
  const saveRelation = async (event) => {
    event.preventDefault();
    await reportAction(async () => {
      const created = await apiRequest('/api/producto-categorias', { method: 'POST', body: { productoId: Number(relationForm.productoId), categoriaId: Number(relationForm.categoriaId) } });
      setRelations((items) => [...items, created]); setRelationForm({ productoId: '', categoriaId: '' });
    });
  };
  const deleteRelation = async (relation) => {
    await reportAction(async () => {
      await apiRequest(`/api/producto-categorias/${relation.id}`, { method: 'DELETE' });
      setRelations((items) => items.filter((item) => item.id !== relation.id));
      await refreshProducts();
    });
  };
  const updateSaleStatus = async (sale, estado) => {
    await reportAction(async () => {
      const updated = await apiRequest(`/api/ventas/${sale.id}/estado`, { method: 'PATCH', body: { estado } });
      setSales((items) => items.map((item) => item.id === sale.id ? updated : item));
    });
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setFormOpen(true);
  };

  const handleSave = async (data) => {
    setActionError('');
    try {
      if (editing) await updateProduct(editing.id, data);
      else await addProduct({ ...data, destacada: false });
      setFormOpen(false);
    } catch (requestError) {
      setActionError(requestError.message);
    }
  };

  const handleDelete = async (p) => {
    if (window.confirm(`¿Eliminar "${p.name}"? Esta acción no se puede deshacer.`)) {
      setActionError('');
      try {
        await deleteProduct(p.id);
      } catch (requestError) {
        setActionError(requestError.message);
      }
    }
  };

  const handleStockChange = async (id, delta) => {
    setActionError('');
    try {
      await adjustStock(id, delta);
    } catch (requestError) {
      setActionError(requestError.message);
    }
  };

  const handleFeaturedChange = async (id, destacada) => {
    setActionError('');
    try {
      await updateProduct(id, { destacada });
    } catch (requestError) {
      setActionError(requestError.message);
    }
  };

  const withStock = products.filter((p) => p.stock !== undefined);
  const totalStock = withStock.reduce((sum, p) => sum + p.stock, 0);
  const totalValue = withStock.reduce((sum, p) => sum + p.price * p.stock, 0);
  const soldOut = withStock.filter((p) => p.stock === 0).length;
  const lowStock = withStock.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK).length;
  const mostExpensive = products.length
    ? products.reduce((max, p) => (p.price > max.price ? p : max), products[0])
    : null;

  const stats = [
    { label: 'Productos', value: products.length },
    { label: 'Unidades en stock', value: totalStock },
    { label: 'Valor del inventario', value: `$${totalValue.toLocaleString('es-CL')}` },
    { label: 'Agotados', value: soldOut, className: soldOut > 0 ? 'text-danger' : '' },
    { label: 'Stock bajo', value: lowStock, className: lowStock > 0 ? 'text-warning-emphasis' : '' },
    {
      label: 'Carta más cara',
      value: mostExpensive ? mostExpensive.name : '—',
      note: mostExpensive ? `$${mostExpensive.price.toLocaleString('es-CL')}` : '',
    },
  ];

  const filtered = products.filter((p) => {
    const matchesText = normalize(`${p.name} ${p.description}`).includes(normalize(search));
    const matchesStock =
      stockFilter === 'all' ||
      (stockFilter === 'soldout' && p.stock === 0) ||
      (stockFilter === 'low' && p.stock > 0 && p.stock <= LOW_STOCK);
    return matchesText && matchesStock;
  });

  return (
    <Container className="my-5">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="h3 fw-bold mb-0">Panel de administración</h1>
          <small className="text-muted">Sesión: {user.name}</small>
        </div>
        <Button variant="outline-danger" onClick={handleLogout}>
          Cerrar sesión
        </Button>
      </div>

      {error && <Alert variant="danger">No se pudieron cargar los productos: {error}</Alert>}
      {actionError && <Alert variant="danger" onClose={() => setActionError('')} dismissible>{actionError}</Alert>}
      {adminDataError && <Alert variant="warning" onClose={() => setAdminDataError('')} dismissible>{adminDataError}</Alert>}

      <Row xs={1} sm={2} lg={3} className="g-3 mb-4">
        {stats.map((s) => (
          <Col key={s.label}>
            <Card body className="text-center shadow-sm h-100">
              <div className="text-muted small">{s.label}</div>
              <div className={`fs-3 fw-bold ${s.className || ''}`}>{s.value}</div>
              {s.note && <div className="small text-muted">{s.note}</div>}
            </Card>
          </Col>
        ))}
      </Row>

      <Tabs defaultActiveKey="productos" className="mb-3">
        <Tab eventKey="productos" title="Productos">
          <Card className="p-3 shadow-sm">
            <Row className="g-2 mb-3">
              <Col lg={5}>
                <Form.Control
                  type="search"
                  placeholder="Buscar por nombre o edición..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Buscar producto"
                />
              </Col>
              <Col sm={6} lg={3}>
                <Form.Select
                  value={stockFilter}
                  onChange={(e) => setStockFilter(e.target.value)}
                  aria-label="Filtrar por stock"
                >
                  <option value="all">Todo el stock</option>
                  <option value="soldout">Solo agotados</option>
                  <option value="low">Stock bajo</option>
                </Form.Select>
              </Col>
              <Col sm={6} lg={4} className="d-flex gap-2">
                <Button className="flex-fill" onClick={openNew}>
                  <Plus /> Nuevo producto
                </Button>
              </Col>
            </Row>

            {loading && <div className="text-center py-3"><Spinner animation="border" size="sm" /> Cargando productos…</div>}
            <p className="text-muted small">
              Mostrando {filtered.length} de {products.length} productos
            </p>

            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Carta</th>
                  <th>Idioma</th>
                  <th>Estado</th>
                  <th className="text-end">Precio</th>
                  <th className="text-center">Stock</th>
                  <th>Disponibilidad</th>
                  <th className="text-center">Destacada</th>
                  <th className="text-end">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td>{p.id}</td>
                    <td>{p.name}</td>
                    <td>{p.idioma ?? '—'}</td>
                    <td>{p.estado ?? '—'}</td>
                    <td className="text-end">${p.price.toLocaleString('es-CL')}</td>
                    <td className="text-center text-nowrap">
                      <Button
                        size="sm"
                        variant="outline-secondary"
                        onClick={() => handleStockChange(p.id, -1)}
                        disabled={(p.stock ?? 0) === 0}
                        aria-label={`Quitar una unidad de ${p.name}`}
                      >
                        <Dash />
                      </Button>
                      <span className="mx-2">{p.stock ?? '—'}</span>
                      <Button
                        size="sm"
                        variant="outline-secondary"
                        onClick={() => handleStockChange(p.id, 1)}
                        aria-label={`Agregar una unidad de ${p.name}`}
                      >
                        <Plus />
                      </Button>
                    </td>
                    <td>{stockBadge(p.stock)}</td>
                    <td className="text-center">
                      <Form.Check
                        type="switch"
                        id={`featured-${p.id}`}
                        className="d-inline-block"
                        checked={!!p.destacada}
                        onChange={(e) => handleFeaturedChange(p.id, e.target.checked)}
                        aria-label={`Destacar ${p.name} en el inicio`}
                      />
                    </td>
                    <td className="text-end text-nowrap">
                      <Button
                        size="sm"
                        variant="outline-primary"
                        className="me-1"
                        onClick={() => openEdit(p)}
                        aria-label={`Editar ${p.name}`}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline-danger"
                        onClick={() => handleDelete(p)}
                        aria-label={`Eliminar ${p.name}`}
                      >
                        <Trash />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>

            {filtered.length === 0 && (
              <p className="text-center text-muted mt-3 mb-0">
                No hay productos que coincidan con la búsqueda.
              </p>
            )}
          </Card>
        </Tab>

        <Tab eventKey="categorias" title={`Categorías (${categories.length})`}>
          <Card className="p-3 shadow-sm mb-3">
            <h2 className="h5">Administrar categorías</h2>
            <Form onSubmit={saveCategory} className="d-flex gap-2 mb-3">
              <Form.Control required value={categoryName} onChange={(e) => setCategoryName(e.target.value)} placeholder="Nombre de categoría" />
              <Button type="submit"><Plus /> Crear</Button>
            </Form>
            <Table responsive hover className="mb-0"><thead><tr><th>ID</th><th>Categoría</th><th>Acciones</th></tr></thead>
              <tbody>{categories.map((category) => <tr key={category.id}><td>{category.id}</td><td>{category.nombre}</td><td className="text-nowrap">
                <Button size="sm" variant="outline-primary" className="me-2" onClick={() => editCategory(category)}>Editar</Button>
                <Button size="sm" variant="outline-danger" onClick={() => deleteCategory(category)}>Eliminar</Button>
              </td></tr>)}</tbody>
            </Table>
          </Card>
          <Card className="p-3 shadow-sm">
            <h2 className="h5">Asignar categorías a productos</h2>
            <Form onSubmit={saveRelation} className="d-flex flex-column flex-md-row gap-2 mb-3">
              <Form.Select required value={relationForm.productoId} onChange={(e) => setRelationForm({ ...relationForm, productoId: e.target.value })}>
                <option value="">Selecciona producto…</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
              </Form.Select>
              <Form.Select required value={relationForm.categoriaId} onChange={(e) => setRelationForm({ ...relationForm, categoriaId: e.target.value })}>
                <option value="">Selecciona categoría…</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.nombre}</option>)}
              </Form.Select>
              <Button type="submit">Asignar</Button>
            </Form>
            {relations.map((relation) => <div key={relation.id} className="d-flex justify-content-between border-bottom py-2">
              <span>{relation.producto?.nombre || `Producto #${relation.producto?.id}`} — {relation.categoria?.nombre || `Categoría #${relation.categoria?.id}`}</span>
              <Button size="sm" variant="outline-danger" onClick={() => deleteRelation(relation)}>Quitar</Button>
            </div>)}
          </Card>
        </Tab>

        <Tab eventKey="imagenes" title={`Imágenes (${images.length})`}>
          <Card className="p-3 shadow-sm">
            <h2 className="h5">Imágenes del catálogo</h2>
            <Alert variant="info">El backend guarda una URL pública de imagen; no sube archivos. Usa una URL accesible desde el navegador.</Alert>
            <Form onSubmit={saveImage} className="mb-4">
              <Row className="g-2 align-items-end">
                <Col md={4}><Form.Group><Form.Label>Producto</Form.Label><Form.Select required value={imageForm.productoId} onChange={(e) => setImageForm({ ...imageForm, productoId: e.target.value })}><option value="">Selecciona…</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</Form.Select></Form.Group></Col>
                <Col md={6}><Form.Group><Form.Label>URL de imagen</Form.Label><Form.Control required type="url" value={imageForm.url} onChange={(e) => setImageForm({ ...imageForm, url: e.target.value })} placeholder="https://…" /></Form.Group></Col>
                <Col md={1}><Form.Group><Form.Label>Orden</Form.Label><Form.Control type="number" min="0" value={imageForm.orden} onChange={(e) => setImageForm({ ...imageForm, orden: e.target.value })} /></Form.Group></Col>
                <Col md={1}><Button type="submit" className="w-100">+</Button></Col>
              </Row>
            </Form>
            <Table responsive hover className="mb-0"><thead><tr><th>Vista</th><th>Producto</th><th>Orden</th><th>URL</th><th>Acciones</th></tr></thead>
              <tbody>{images.map((image) => <tr key={image.id}><td><img src={image.url} alt="" style={{ width: 48, height: 64, objectFit: 'cover' }} /></td><td>{image.producto?.nombre || `#${image.producto?.id}`}</td><td>{image.orden}</td><td className="text-break">{image.url}</td><td className="text-nowrap"><Button size="sm" variant="outline-primary" className="me-2" onClick={() => editImage(image)}>URL</Button><Button size="sm" variant="outline-danger" onClick={() => deleteImage(image)}>Eliminar</Button></td></tr>)}</tbody>
            </Table>
          </Card>
        </Tab>

        <Tab eventKey="ventas" title={`Ventas (${sales.length})`}>
          <Card className="p-3 shadow-sm">
            <h2 className="h5">Pedidos y estados</h2>
            <p className="text-muted small">Al cancelar, el backend devuelve el stock asociado. Las transiciones inválidas se rechazan.</p>
            <Table responsive hover className="align-middle mb-0"><thead><tr><th>Pedido</th><th>Fecha</th><th>Cliente</th><th>Total</th><th>Pago</th><th>Envío</th><th>Estado</th></tr></thead>
              <tbody>{sales.map((sale) => <tr key={sale.id}><td>#{sale.id}</td><td>{sale.fecha ? new Date(sale.fecha).toLocaleString('es-CL') : '-'}</td><td>{sale.usuario?.correo || sale.usuario?.nombre || '-'}</td><td>${Number(sale.total || 0).toLocaleString('es-CL')}</td><td>{sale.metodoPago?.nombre || '-'}</td><td>{sale.metodoEnvio?.nombre || '-'}</td><td><Form.Select size="sm" value={sale.estado || 'PENDIENTE'} onChange={(e) => updateSaleStatus(sale, e.target.value)} aria-label={`Estado del pedido ${sale.id}`}>
                {['PENDIENTE', 'PAGADA', 'ENVIADA', 'ENTREGADA', 'CANCELADA'].map((status) => <option key={status} value={status}>{status}</option>)}
              </Form.Select></td></tr>)}</tbody>
            </Table>
            {!sales.length && <p className="text-muted text-center mb-0">Aún no hay pedidos.</p>}
          </Card>
        </Tab>

        <Tab eventKey="usuarios" title={`Usuarios (${users.length})`}>
          <Card className="p-3 shadow-sm">
            {usersError && <Alert variant="danger">No se pudieron cargar los usuarios: {usersError}</Alert>}
            {users.length === 0 ? (
              <p className="text-center text-muted mb-0">Todavía no hay usuarios registrados.</p>
            ) : (
              <Table responsive hover className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Correo</th>
                    <th>Rol</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>{u.nombre}</td>
                      <td>{u.correo}</td>
                      <td>{u.rol?.nombre || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </Tab>
      </Tabs>

      {formOpen && (
        <ProductFormModal
          key={editing ? editing.id : 'nuevo'}
          product={editing}
          onClose={() => setFormOpen(false)}
          onSave={handleSave}
        />
      )}
    </Container>
  );
}

export default Admin;
