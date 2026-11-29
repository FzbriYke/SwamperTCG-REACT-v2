import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Container,
  Form,
  Modal,
  Row,
  Spinner,
} from 'react-bootstrap';
import { apiRequest, getEmbeddedItems } from '../services/api';
import '../styles/pages/Mazos.css';

const emptyForm = { nombre: '', descripcion: '' };

const asArray = (response) =>
  Array.isArray(response) ? response : getEmbeddedItems(response);

const formatPrice = (value) =>
  new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

function Mazos() {
  const [mazos, setMazos] = useState([]);
  const [productos, setProductos] = useState([]);
  const [selectedDeck, setSelectedDeck] = useState(null);

  const [form, setForm] = useState(emptyForm);
  const [editingDeck, setEditingDeck] = useState(null);
  const [showDeckModal, setShowDeckModal] = useState(false);

  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [quantityEdits, setQuantityEdits] = useState({});
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return productos;

    return productos.filter((product) =>
      product.nombre?.toLowerCase().includes(term)
    );
  }, [productos, search]);

  const loadDecks = async () => {
    const response = await apiRequest('/api/mazos/mias');
    setMazos(asArray(response));
  };

  const loadData = async () => {
    setLoading(true);
    setError('');

    try {
      const [deckResponse, productResponse] = await Promise.all([
        apiRequest('/api/mazos/mias'),
        apiRequest('/api/productos'),
      ]);

      setMazos(asArray(deckResponse));
      setProductos(asArray(productResponse));
    } catch (requestError) {
      setError(requestError.message || 'No se pudieron cargar los mazos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const applyDeckUpdate = (updatedDeck) => {
    setSelectedDeck(updatedDeck);
    setMazos((current) =>
      current.map((deck) => (deck.id === updatedDeck.id ? updatedDeck : deck))
    );
    setQuantityEdits(
      Object.fromEntries(
        (updatedDeck.cartas || []).map((card) => [
          card.productoId,
          String(card.cantidad),
        ])
      )
    );
  };

  const openCreateModal = () => {
    setEditingDeck(null);
    setForm(emptyForm);
    setShowDeckModal(true);
  };

  const openEditModal = (deck) => {
    setEditingDeck(deck);
    setForm({
      nombre: deck.nombre || '',
      descripcion: deck.descripcion || '',
    });
    setShowDeckModal(true);
  };

  const saveDeck = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');

    try {
      const payload = {
        nombre: form.nombre.trim(),
        descripcion: form.descripcion.trim(),
      };

      await apiRequest(
        editingDeck
          ? `/api/mazos/mias/${editingDeck.id}`
          : '/api/mazos/mias',
        {
          method: editingDeck ? 'PUT' : 'POST',
          body: payload,
        }
      );

      await loadDecks();
      setShowDeckModal(false);
      setNotice(editingDeck ? 'Mazo actualizado.' : 'Mazo creado.');
    } catch (requestError) {
      setError(requestError.message || 'No se pudo guardar el mazo.');
    } finally {
      setSaving(false);
    }
  };

  const openDeck = async (deck) => {
    setError('');
    setNotice('');

    try {
      const detail = await apiRequest(`/api/mazos/mias/${deck.id}`);
      setSelectedDeck(detail);
      setQuantityEdits(
        Object.fromEntries(
          (detail.cartas || []).map((card) => [
            card.productoId,
            String(card.cantidad),
          ])
        )
      );
    } catch (requestError) {
      setError(requestError.message || 'No se pudo abrir el mazo.');
    }
  };

  const deleteDeck = async (deck) => {
    if (!window.confirm(`¿Eliminar el mazo "${deck.nombre}"?`)) return;

    setError('');
    setNotice('');

    try {
      await apiRequest(`/api/mazos/mias/${deck.id}`, { method: 'DELETE' });
      setMazos((current) => current.filter((item) => item.id !== deck.id));

      if (selectedDeck?.id === deck.id) {
        setSelectedDeck(null);
      }

      setNotice('Mazo eliminado.');
    } catch (requestError) {
      setError(requestError.message || 'No se pudo eliminar el mazo.');
    }
  };

  const addCard = async (event) => {
    event.preventDefault();
    if (!selectedDeck || !productId) return;

    setSaving(true);
    setError('');
    setNotice('');

    try {
      const updatedDeck = await apiRequest(
        `/api/mazos/mias/${selectedDeck.id}/cartas`,
        {
          method: 'POST',
          body: {
            productoId: Number(productId),
            cantidad: Number(quantity),
          },
        }
      );

      applyDeckUpdate(updatedDeck);
      setProductId('');
      setQuantity(1);
      setNotice('Carta agregada al álbum.');
    } catch (requestError) {
      setError(requestError.message || 'No se pudo agregar la carta.');
    } finally {
      setSaving(false);
    }
  };

  const updateCardQuantity = async (card) => {
    const newQuantity = Number(quantityEdits[card.productoId]);

    if (!Number.isInteger(newQuantity) || newQuantity < 1) {
      setError('La cantidad debe ser un número entero mayor que cero.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');

    try {
      const updatedDeck = await apiRequest(
        `/api/mazos/mias/${selectedDeck.id}/cartas/${card.productoId}`,
        {
          method: 'PATCH',
          body: { cantidad: newQuantity },
        }
      );

      applyDeckUpdate(updatedDeck);
      setNotice('Cantidad actualizada.');
    } catch (requestError) {
      setError(requestError.message || 'No se pudo actualizar la cantidad.');
    } finally {
      setSaving(false);
    }
  };

  const removeCard = async (card) => {
    setSaving(true);
    setError('');
    setNotice('');

    try {
      await apiRequest(
        `/api/mazos/mias/${selectedDeck.id}/cartas/${card.productoId}`,
        { method: 'DELETE' }
      );

      // El endpoint responde 204, por eso luego volvemos a cargar el mazo.
      const updatedDeck = await apiRequest(
        `/api/mazos/mias/${selectedDeck.id}`
      );

      applyDeckUpdate(updatedDeck);
      setNotice('Carta quitada del álbum.');
    } catch (requestError) {
      setError(requestError.message || 'No se pudo quitar la carta.');
    } finally {
      setSaving(false);
    }
  };

  const totalCards = (deck) =>
    (deck.cartas || []).reduce(
      (total, card) => total + Number(card.cantidad || 0),
      0
    );

  const albumSlots = selectedDeck
    ? Array.from(
        {
          length: Math.max(
            9,
            Math.ceil((selectedDeck.cartas?.length || 0) / 9) * 9
          ),
        },
        (_, index) => selectedDeck.cartas?.[index] || null
      )
    : [];

  return (
    <Container className="my-5">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h1 className="h2 fw-bold mb-1">Mis mazos</h1>
          <p className="text-muted mb-0">
            Crea y organiza tus cartas favoritas.
          </p>
        </div>
        <Button onClick={openCreateModal}>Crear mazo</Button>
      </div>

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
        <div className="text-center py-5">
          <Spinner />
          <span className="ms-2">Cargando mazos…</span>
        </div>
      ) : mazos.length === 0 ? (
        <Card className="p-4 text-center">
          <p className="mb-3">Todavía no tienes mazos creados.</p>
          <Button className="align-self-center" onClick={openCreateModal}>
            Crear mi primer mazo
          </Button>
        </Card>
      ) : (
        <Row className="g-3">
          {mazos.map((deck) => (
            <Col key={deck.id} md={6} lg={4}>
              <Card className="h-100 shadow-sm">
                <Card.Body>
                  <Card.Title>{deck.nombre}</Card.Title>
                  <Card.Text className="text-muted">
                    {deck.descripcion || 'Sin descripción'}
                  </Card.Text>
                  <Badge bg="secondary">{totalCards(deck)} cartas</Badge>

                  {deck.fechaCreacion && (
                    <div className="small text-muted mt-2">
                      Creado:{' '}
                      {new Date(deck.fechaCreacion).toLocaleDateString('es-CL')}
                    </div>
                  )}
                </Card.Body>

                <Card.Footer className="d-flex gap-2 bg-white">
                  <Button size="sm" onClick={() => openDeck(deck)}>
                    Abrir álbum
                  </Button>
                  <Button
                    size="sm"
                    variant="outline-primary"
                    onClick={() => openEditModal(deck)}
                  >
                    Editar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline-danger"
                    onClick={() => deleteDeck(deck)}
                  >
                    Eliminar
                  </Button>
                </Card.Footer>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <Modal
        show={showDeckModal}
        onHide={() => setShowDeckModal(false)}
        centered
      >
        <Form onSubmit={saveDeck}>
          <Modal.Header closeButton>
            <Modal.Title>
              {editingDeck ? 'Editar mazo' : 'Crear mazo'}
            </Modal.Title>
          </Modal.Header>

          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>Nombre del mazo</Form.Label>
              <Form.Control
                required
                maxLength={80}
                value={form.nombre}
                onChange={(event) =>
                  setForm({ ...form, nombre: event.target.value })
                }
              />
            </Form.Group>

            <Form.Group>
              <Form.Label>Descripción (opcional)</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                maxLength={300}
                value={form.descripcion}
                onChange={(event) =>
                  setForm({ ...form, descripcion: event.target.value })
                }
              />
            </Form.Group>
          </Modal.Body>

          <Modal.Footer>
            <Button
              type="button"
              variant="outline-secondary"
              onClick={() => setShowDeckModal(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal
        show={Boolean(selectedDeck)}
        onHide={() => setSelectedDeck(null)}
        size="xl"
        centered
        scrollable
        className="album-modal"
      >
        {selectedDeck && (
          <>
            <Modal.Header closeButton className="album-modal-header">
              <div>
                <div className="album-kicker">MI COLECCIÓN</div>
                <Modal.Title>{selectedDeck.nombre}</Modal.Title>
                <div className="small text-muted">
                  {selectedDeck.descripcion || 'Álbum de cartas Pokémon'}
                </div>
              </div>
            </Modal.Header>

            <Modal.Body>
              {error && (
                <Alert variant="danger" dismissible onClose={() => setError('')}>
                  {error}
                </Alert>
              )}
              {notice && (
                <Alert
                  variant="success"
                  dismissible
                  onClose={() => setNotice('')}
                >
                  {notice}
                </Alert>
              )}

              <div className="album-add-panel">
                <h2 className="h5">Agregar cartas al álbum</h2>
                <Form onSubmit={addCard}>
                  <Row className="g-2 align-items-end">
                    <Col md={7}>
                      <Form.Label>Buscar carta</Form.Label>
                      <Form.Control
                        className="mb-2"
                        placeholder="Filtrar por nombre..."
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                      />
                      <Form.Select
                        required
                        value={productId}
                        onChange={(event) => setProductId(event.target.value)}
                      >
                        <option value="">Selecciona una carta...</option>
                        {filteredProducts.map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.nombre} — {formatPrice(product.precio)}
                          </option>
                        ))}
                      </Form.Select>
                    </Col>

                    <Col md={2}>
                      <Form.Label>Cantidad</Form.Label>
                      <Form.Control
                        type="number"
                        min="1"
                        step="1"
                        required
                        value={quantity}
                        onChange={(event) => setQuantity(event.target.value)}
                      />
                    </Col>

                    <Col md={3}>
                      <Button
                        type="submit"
                        className="w-100"
                        disabled={saving || !productId}
                      >
                        {saving ? 'Agregando…' : 'Agregar al álbum'}
                      </Button>
                    </Col>
                  </Row>
                </Form>
              </div>

              <div className="album-book">
                <div className="album-page">
                  <div className="album-page-heading">
                    <span>Cartas del mazo</span>
                    <span>{totalCards(selectedDeck)} cartas</span>
                  </div>

                  <div className="album-grid">
                    {albumSlots.map((card, index) =>
                      card ? (
                        <article
                          className="album-slot"
                          key={card.productoId}
                        >
                          <span className="album-quantity">
                            x{card.cantidad}
                          </span>

                          <div className="album-image-frame">
                            {card.imagen ? (
                              <img src={card.imagen} alt={card.nombre} />
                            ) : (
                              <span>Sin imagen</span>
                            )}
                          </div>

                          <div className="album-card-name">{card.nombre}</div>
                          <div className="album-card-price">
                            {formatPrice(card.precio)}
                          </div>

                          <div className="album-card-controls">
                            <Form.Control
                              aria-label={`Cantidad de ${card.nombre}`}
                              type="number"
                              min="1"
                              step="1"
                              value={
                                quantityEdits[card.productoId] ??
                                String(card.cantidad)
                              }
                              onChange={(event) =>
                                setQuantityEdits({
                                  ...quantityEdits,
                                  [card.productoId]: event.target.value,
                                })
                              }
                            />

                            <Button
                              size="sm"
                              variant="outline-primary"
                              disabled={saving}
                              onClick={() => updateCardQuantity(card)}
                            >
                              Guardar
                            </Button>

                            <Button
                              size="sm"
                              variant="outline-danger"
                              disabled={saving}
                              onClick={() => removeCard(card)}
                            >
                              Quitar
                            </Button>
                          </div>
                        </article>
                      ) : (
                        <div
                          className="album-slot album-empty"
                          key={`empty-${index}`}
                        >
                          <span className="album-empty-plus">+</span>
                          <span>Espacio disponible</span>
                        </div>
                      )
                    )}
                  </div>
                </div>
              </div>
            </Modal.Body>
          </>
        )}
      </Modal>
    </Container>
  );
}

export default Mazos;