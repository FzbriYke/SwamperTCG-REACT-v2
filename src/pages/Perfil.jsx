import { useEffect, useMemo, useState } from 'react';
import {
  Container, Card, Button, Form, Row, Col, Alert, Spinner,
  ListGroup, Table, Modal, Badge,
} from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest, getEmbeddedItems } from '../services/api';

const emptyAddress = {
  calle: '',
  numero: '',
  departamento: '',
  regionId: '',
  comunaId: '',
};

const formatPrice = (value) =>
  new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const formatDate = (value) => {
  if (!value) return 'No disponible';

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'No disponible'
    : date.toLocaleString('es-CL');
};

const statusVariant = (status) => {
  switch (String(status || '').toUpperCase()) {
    case 'PENDIENTE': return 'warning';
    case 'PAGADA': return 'info';
    case 'ENVIADA': return 'primary';
    case 'ENTREGADA': return 'success';
    case 'CANCELADA': return 'danger';
    default: return 'secondary';
  }
};

function Perfil() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState([]);
  const [regions, setRegions] = useState([]);
  const [communes, setCommunes] = useState([]);
  const [form, setForm] = useState(emptyAddress);
  const [editingId, setEditingId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [purchases, setPurchases] = useState([]);
  const [loadingPurchases, setLoadingPurchases] = useState(true);
  const [purchaseError, setPurchaseError] = useState('');
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [purchaseDetail, setPurchaseDetail] = useState(null);
  const [loadingPurchaseDetail, setLoadingPurchaseDetail] = useState(false);
  const [purchaseDetailError, setPurchaseDetailError] = useState('');
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);

  const visibleCommunes = useMemo(
    () => communes.filter((commune) =>
      !form.regionId ||
      String(commune.region?.id ?? commune.regionId) === form.regionId
    ),
    [communes, form.regionId]
  );

  const loadProfileData = async () => {
    setLoading(true);
    setError('');

    try {
      const [myAddresses, regionData, communeData] = await Promise.all([
        apiRequest('/api/direcciones/mias'),
        apiRequest('/api/regiones'),
        apiRequest('/api/comunas'),
      ]);

      setAddresses(
        Array.isArray(myAddresses) ? myAddresses : getEmbeddedItems(myAddresses)
      );
      setRegions(getEmbeddedItems(regionData));
      setCommunes(getEmbeddedItems(communeData));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  const loadPurchases = async () => {
    setLoadingPurchases(true);
    setPurchaseError('');

    try {
      const response = await apiRequest('/api/ventas/mias');
      const items = Array.isArray(response)
        ? response
        : getEmbeddedItems(response);

      setPurchases(
        [...items].sort(
          (a, b) => new Date(b.fecha || 0) - new Date(a.fecha || 0)
        )
      );
    } catch (requestError) {
      setPurchaseError(requestError.message);
    } finally {
      setLoadingPurchases(false);
    }
  };

  useEffect(() => {
    loadProfileData();
    loadPurchases();
  }, []);

  const resetForm = () => {
    setForm(emptyAddress);
    setEditingId(null);
  };

  const beginEdit = (address) => {
    const regionId = address.comuna?.region?.id;

    setForm({
      calle: address.calle || '',
      numero: address.numero || '',
      departamento: address.departamento || '',
      regionId: regionId ? String(regionId) : '',
      comunaId: address.comuna?.id ? String(address.comuna.id) : '',
    });
    setEditingId(address.id);
    setNotice('');
  };

  const saveAddress = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');

    try {
      const payload = {
        calle: form.calle.trim(),
        numero: form.numero.trim(),
        departamento: form.departamento.trim() || null,
        comunaId: Number(form.comunaId),
      };

      await apiRequest(
        editingId
          ? `/api/direcciones/mias/${editingId}`
          : '/api/direcciones/mias',
        {
          method: editingId ? 'PUT' : 'POST',
          body: payload,
        }
      );

      resetForm();
      setNotice(editingId ? 'Dirección actualizada.' : 'Dirección guardada.');
      await loadProfileData();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteAddress = async (id) => {
    if (!window.confirm('¿Eliminar esta dirección?')) return;

    setError('');
    setNotice('');

    try {
      await apiRequest(`/api/direcciones/mias/${id}`, { method: 'DELETE' });
      setAddresses((current) =>
        current.filter((address) => address.id !== id)
      );

      if (editingId === id) resetForm();
      setNotice('Dirección eliminada.');
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const openPurchaseDetails = async (purchase) => {
    setSelectedPurchase(purchase);
    setPurchaseDetail(null);
    setPurchaseDetailError('');
    setLoadingPurchaseDetail(true);
    setShowPurchaseModal(true);

    try {
      const detail = await apiRequest(`/api/ventas/mias/${purchase.id}`);
      setPurchaseDetail(detail);
    } catch (requestError) {
      setPurchaseDetailError(requestError.message);
    } finally {
      setLoadingPurchaseDetail(false);
    }
  };

  const closePurchaseModal = () => {
    setShowPurchaseModal(false);
    setSelectedPurchase(null);
    setPurchaseDetail(null);
    setPurchaseDetailError('');
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const addressLabel = (address) =>
    `${address.calle} ${address.numero}${
      address.departamento ? `, depto. ${address.departamento}` : ''
    }, ${address.comuna?.nombre || ''}${
      address.comuna?.region?.nombre
        ? `, ${address.comuna.region.nombre}`
        : ''
    }`;

  const currentPurchase = purchaseDetail || selectedPurchase;

  return (
    <Container className="my-5" style={{ maxWidth: '900px' }}>
      <Card className="p-4 shadow-sm mb-4">
        <h1 className="h3 fw-bold mb-4">Mi perfil</h1>
        <p className="mb-1"><strong>Nombre:</strong> {user?.name}</p>
        <p className="mb-4"><strong>Correo:</strong> {user?.email}</p>
        <Button
          variant="outline-danger"
          className="align-self-start"
          onClick={handleLogout}
        >
          Cerrar sesión
        </Button>
      </Card>

      <Card className="p-4 shadow-sm mb-4">
        <h2 className="h4 mb-3">Mis compras</h2>

        {purchaseError && (
          <Alert
            variant="danger"
            dismissible
            onClose={() => setPurchaseError('')}
          >
            No se pudo cargar el historial: {purchaseError}
          </Alert>
        )}

        {loadingPurchases ? (
          <div><Spinner size="sm" /> Cargando compras…</div>
        ) : purchases.length ? (
          <Table responsive bordered hover className="align-middle mb-0">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Fecha</th>
                <th>Total</th>
                <th>Estado</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {purchases.map((purchase) => (
                <tr key={purchase.id}>
                  <td>#{purchase.id}</td>
                  <td>{formatDate(purchase.fecha)}</td>
                  <td>{formatPrice(purchase.total)}</td>
                  <td>
                    <Badge bg={statusVariant(purchase.estado)}>
                      {purchase.estado || 'Sin estado'}
                    </Badge>
                  </td>
                  <td>
                    <Button
                      size="sm"
                      variant="outline-primary"
                      onClick={() => openPurchaseDetails(purchase)}
                    >
                      Ver detalle
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <p className="text-muted mb-0">Todavía no tienes compras registradas.</p>
        )}
      </Card>

      <Card className="p-4 shadow-sm">
        <h2 className="h4 mb-3">Mis direcciones</h2>

        {error && (
          <Alert variant="danger" dismissible onClose={() => setError('')}>
            {error}
          </Alert>
        )}
        {notice && (
          <Alert variant="success" dismissible onClose={() => setNotice('')}>
            {notice}
          </Alert>
        )}

        {loading ? (
          <div><Spinner size="sm" /> Cargando direcciones y comunas…</div>
        ) : (
          <>
            <ListGroup className="mb-4">
              {addresses.length ? (
                addresses.map((address) => (
                  <ListGroup.Item
                    key={address.id}
                    className="d-flex justify-content-between align-items-center gap-3"
                  >
                    <span>{addressLabel(address)}</span>
                    <span className="text-nowrap">
                      <Button
                        size="sm"
                        variant="outline-primary"
                        className="me-2"
                        onClick={() => beginEdit(address)}
                      >
                        Editar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline-danger"
                        onClick={() => deleteAddress(address.id)}
                      >
                        Eliminar
                      </Button>
                    </span>
                  </ListGroup.Item>
                ))
              ) : (
                <ListGroup.Item className="text-muted">
                  Aún no tienes direcciones guardadas.
                </ListGroup.Item>
              )}
            </ListGroup>

            <h3 className="h5">
              {editingId ? 'Editar dirección' : 'Agregar dirección'}
            </h3>

            <Form onSubmit={saveAddress}>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Calle</Form.Label>
                    <Form.Control
                      required
                      value={form.calle}
                      onChange={(e) =>
                        setForm({ ...form, calle: e.target.value })
                      }
                    />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group className="mb-3">
                    <Form.Label>Número</Form.Label>
                    <Form.Control
                      required
                      value={form.numero}
                      onChange={(e) =>
                        setForm({ ...form, numero: e.target.value })
                      }
                    />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group className="mb-3">
                    <Form.Label>Depto. (opcional)</Form.Label>
                    <Form.Control
                      value={form.departamento}
                      onChange={(e) =>
                        setForm({ ...form, departamento: e.target.value })
                      }
                    />
                  </Form.Group>
                </Col>
              </Row>

              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Región</Form.Label>
                    <Form.Select
                      required
                      value={form.regionId}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          regionId: e.target.value,
                          comunaId: '',
                        })
                      }
                    >
                      <option value="">Selecciona…</option>
                      {regions.map((region) => (
                        <option key={region.id} value={region.id}>
                          {region.nombre}
                        </option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Comuna</Form.Label>
                    <Form.Select
                      required
                      disabled={!form.regionId}
                      value={form.comunaId}
                      onChange={(e) =>
                        setForm({ ...form, comunaId: e.target.value })
                      }
                    >
                      <option value="">Selecciona…</option>
                      {visibleCommunes.map((commune) => (
                        <option key={commune.id} value={commune.id}>
                          {commune.nombre}
                        </option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>

              <div className="d-flex gap-2">
                <Button
                  type="submit"
                  disabled={saving || !form.comunaId}
                >
                  {saving
                    ? 'Guardando…'
                    : editingId
                      ? 'Guardar cambios'
                      : 'Guardar dirección'}
                </Button>
                {editingId && (
                  <Button
                    type="button"
                    variant="outline-secondary"
                    onClick={resetForm}
                  >
                    Cancelar
                  </Button>
                )}
              </div>
            </Form>
          </>
        )}
      </Card>

      <Modal
        show={showPurchaseModal}
        onHide={closePurchaseModal}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title>
            Detalle del pedido #{selectedPurchase?.id}
          </Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {loadingPurchaseDetail && (
            <div className="mb-3">
              <Spinner size="sm" /> Cargando detalle…
            </div>
          )}

          {purchaseDetailError && (
            <Alert variant="warning">
              No se pudo actualizar el detalle desde el servidor. Se muestran
              los datos disponibles del historial.
            </Alert>
          )}

          {currentPurchase && (
            <ListGroup variant="flush">
              <ListGroup.Item>
                <strong>Fecha:</strong> {formatDate(currentPurchase.fecha)}
              </ListGroup.Item>
              <ListGroup.Item>
                <strong>Estado:</strong>{' '}
                <Badge bg={statusVariant(currentPurchase.estado)}>
                  {currentPurchase.estado || 'Sin estado'}
                </Badge>
              </ListGroup.Item>
              <ListGroup.Item>
                <strong>Total:</strong> {formatPrice(currentPurchase.total)}
              </ListGroup.Item>
              <ListGroup.Item>
                <strong>Método de pago:</strong>{' '}
                {currentPurchase.metodoPago?.nombre || 'No disponible'}
              </ListGroup.Item>
              <ListGroup.Item>
                <strong>Método de envío:</strong>{' '}
                {currentPurchase.metodoEnvio?.nombre || 'No disponible'}
              </ListGroup.Item>
              <ListGroup.Item>
                <strong>Costo de envío:</strong>{' '}
                {formatPrice(currentPurchase.costoEnvio)}
              </ListGroup.Item>
              <ListGroup.Item>
                <strong>Dirección de despacho:</strong>{' '}
                {currentPurchase.direccionEnvio || 'No disponible'}
              </ListGroup.Item>
            </ListGroup>
          )}
        </Modal.Body>

        <Modal.Footer>
          <Button variant="secondary" onClick={closePurchaseModal}>
            Cerrar
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
}

export default Perfil;