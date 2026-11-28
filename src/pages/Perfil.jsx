import { useEffect, useMemo, useState } from 'react';
import { Container, Card, Button, Form, Row, Col, Alert, Spinner, ListGroup } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest, getEmbeddedItems } from '../services/api';

const emptyAddress = { calle: '', numero: '', departamento: '', regionId: '', comunaId: '' };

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

  const visibleCommunes = useMemo(() => communes.filter((commune) =>
    !form.regionId || String(commune.region?.id ?? commune.regionId) === form.regionId
  ), [communes, form.regionId]);

  const loadProfileData = async () => {
    setLoading(true);
    setError('');
    try {
      const [myAddresses, regionData, communeData] = await Promise.all([
        apiRequest('/api/direcciones/mias'), apiRequest('/api/regiones'), apiRequest('/api/comunas'),
      ]);
      setAddresses(Array.isArray(myAddresses) ? myAddresses : getEmbeddedItems(myAddresses));
      setRegions(getEmbeddedItems(regionData));
      setCommunes(getEmbeddedItems(communeData));
    } catch (requestError) {
      setError(requestError.message);
    } finally { setLoading(false); }
  };

  useEffect(() => { loadProfileData(); }, []);

  const resetForm = () => { setForm(emptyAddress); setEditingId(null); };
  const beginEdit = (address) => {
    const regionId = address.comuna?.region?.id;
    setForm({
      calle: address.calle || '', numero: address.numero || '',
      departamento: address.departamento || '', regionId: regionId ? String(regionId) : '',
      comunaId: address.comuna?.id ? String(address.comuna.id) : '',
    });
    setEditingId(address.id);
    setNotice('');
  };

  const saveAddress = async (event) => {
    event.preventDefault();
    setSaving(true); setError(''); setNotice('');
    try {
      const payload = {
        calle: form.calle.trim(), numero: form.numero.trim(),
        departamento: form.departamento.trim() || null, comunaId: Number(form.comunaId),
      };
      await apiRequest(editingId ? `/api/direcciones/mias/${editingId}` : '/api/direcciones/mias', {
        method: editingId ? 'PUT' : 'POST', body: payload,
      });
      resetForm();
      setNotice(editingId ? 'Dirección actualizada.' : 'Dirección guardada.');
      await loadProfileData();
    } catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  };

  const deleteAddress = async (id) => {
    if (!window.confirm('¿Eliminar esta dirección?')) return;
    setError(''); setNotice('');
    try {
      await apiRequest(`/api/direcciones/mias/${id}`, { method: 'DELETE' });
      setAddresses((current) => current.filter((address) => address.id !== id));
      if (editingId === id) resetForm();
      setNotice('Dirección eliminada.');
    } catch (requestError) { setError(requestError.message); }
  };

  const handleLogout = () => { logout(); navigate('/'); };

  const addressLabel = (address) => `${address.calle} ${address.numero}${address.departamento ? `, depto. ${address.departamento}` : ''}, ${address.comuna?.nombre || ''}${address.comuna?.region?.nombre ? `, ${address.comuna.region.nombre}` : ''}`;

  return <Container className="my-5" style={{ maxWidth: '900px' }}>
    <Card className="p-4 shadow-sm mb-4">
      <h1 className="h3 fw-bold mb-4">Mi perfil</h1>
      <p className="mb-1"><strong>Nombre:</strong> {user?.name}</p>
      <p className="mb-4"><strong>Correo:</strong> {user?.email}</p>
      <Button variant="outline-danger" className="align-self-start" onClick={handleLogout}>Cerrar sesión</Button>
    </Card>

    <Card className="p-4 shadow-sm">
      <h2 className="h4 mb-3">Mis direcciones</h2>
      {error && <Alert variant="danger" dismissible onClose={() => setError('')}>{error}</Alert>}
      {notice && <Alert variant="success" dismissible onClose={() => setNotice('')}>{notice}</Alert>}
      {loading ? <div><Spinner size="sm" /> Cargando direcciones y comunas…</div> : <>
        <ListGroup className="mb-4">
          {addresses.length ? addresses.map((address) => <ListGroup.Item key={address.id} className="d-flex justify-content-between align-items-center gap-3">
            <span>{addressLabel(address)}</span>
            <span className="text-nowrap"><Button size="sm" variant="outline-primary" className="me-2" onClick={() => beginEdit(address)}>Editar</Button>
              <Button size="sm" variant="outline-danger" onClick={() => deleteAddress(address.id)}>Eliminar</Button></span>
          </ListGroup.Item>) : <ListGroup.Item className="text-muted">Aún no tienes direcciones guardadas.</ListGroup.Item>}
        </ListGroup>

        <h3 className="h5">{editingId ? 'Editar dirección' : 'Agregar dirección'}</h3>
        <Form onSubmit={saveAddress}>
          <Row>
            <Col md={6}><Form.Group className="mb-3"><Form.Label>Calle</Form.Label><Form.Control required value={form.calle} onChange={(e) => setForm({ ...form, calle: e.target.value })} /></Form.Group></Col>
            <Col md={3}><Form.Group className="mb-3"><Form.Label>Número</Form.Label><Form.Control required value={form.numero} onChange={(e) => setForm({ ...form, numero: e.target.value })} /></Form.Group></Col>
            <Col md={3}><Form.Group className="mb-3"><Form.Label>Depto. (opcional)</Form.Label><Form.Control value={form.departamento} onChange={(e) => setForm({ ...form, departamento: e.target.value })} /></Form.Group></Col>
          </Row>
          <Row>
            <Col md={6}><Form.Group className="mb-3"><Form.Label>Región</Form.Label><Form.Select required value={form.regionId} onChange={(e) => setForm({ ...form, regionId: e.target.value, comunaId: '' })}><option value="">Selecciona…</option>{regions.map((region) => <option key={region.id} value={region.id}>{region.nombre}</option>)}</Form.Select></Form.Group></Col>
            <Col md={6}><Form.Group className="mb-3"><Form.Label>Comuna</Form.Label><Form.Select required disabled={!form.regionId} value={form.comunaId} onChange={(e) => setForm({ ...form, comunaId: e.target.value })}><option value="">Selecciona…</option>{visibleCommunes.map((commune) => <option key={commune.id} value={commune.id}>{commune.nombre}</option>)}</Form.Select></Form.Group></Col>
          </Row>
          <div className="d-flex gap-2"><Button type="submit" disabled={saving || !form.comunaId}>{saving ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Guardar dirección'}</Button>{editingId && <Button type="button" variant="outline-secondary" onClick={resetForm}>Cancelar</Button>}</div>
        </Form>
      </>}
    </Card>
  </Container>;
}

export default Perfil;
