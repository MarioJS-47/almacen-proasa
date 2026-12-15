
import './App.css';
import { useEffect, useState } from 'react';

const clasesEstadoPedido = {
  Pendiente: 'rpk-record-pending',
  Iniciado: 'rpk-record-started',
};

const obtenerRpks = async () => {
  const response = await fetch('/api/rpks');
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || 'No se pudieron cargar los RPK.');
  }
  if (!Array.isArray(result) || result.some((pedido) => !pedido || typeof pedido.rpk !== 'string')) {
    throw new Error('La respuesta de la API tiene un formato inválido.');
  }

  return result;
};

function App() {

  const [vista, setVista] = useState('Dashboard');
  const [rpks, setRpks] = useState([]);
  const [cargandoRpks, setCargandoRpks] = useState(true);
  const [errorCargaRpks, setErrorCargaRpks] = useState('');
  const [mostrarFormularioRegistro, setMostrarFormularioRegistro] = useState(false);
  const [guardandoRpk, setGuardandoRpk] = useState(false);
  const [mensajeRegistro, setMensajeRegistro] = useState('');
  const [rpkActualizando, setRpkActualizando] = useState('');
  const [errorHora, setErrorHora] = useState('');
  const [rpkParaIniciar, setRpkParaIniciar] = useState('');
  const [errorInicio, setErrorInicio] = useState('');

  useEffect(() => {
    obtenerRpks()
      .then(setRpks)
      .catch((error) => {
        setErrorCargaRpks(
          error instanceof Error ? error.message : 'No se pudieron cargar los RPK.'
        );
      })
      .finally(() => setCargandoRpks(false));
  }, []);

  const registrarRpk = async (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const valorRpk = new FormData(form).get('rpk');
    const rpk = typeof valorRpk === 'string' ? valorRpk.trim() : '';

    if (!rpk) {
      setMensajeRegistro('El RPK es obligatorio.');
      return;
    }

    setGuardandoRpk(true);
    setMensajeRegistro('');

    try {
      const response = await fetch('/api/rpk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rpk }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'No se pudo registrar el RPK.');
      }

      setMensajeRegistro(result.message);
      setRpks((currentRpks) => [...currentRpks, {
        rpk,
        asignado: null,
        inicio: null,
        fin: null,
        status: 'Pendiente',
      }]);
      form.reset();
    } catch (error) {
      setMensajeRegistro(
        error instanceof Error
          ? `Error: ${error.message}`
          : 'Error: no se pudo registrar el RPK.'
      );
    } finally {
      setGuardandoRpk(false);
    }
  };

  const actualizarHora = async (rpk, campo) => {
    setRpkActualizando(rpk);
    setErrorHora('');

    try {
      const response = await fetch('/api/rpk/hora', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rpk, campo }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'No se pudo actualizar la hora.');
      }

      setRpks((currentRpks) => currentRpks.map((pedido) => (
        pedido.rpk === rpk
          ? { ...pedido, [result.campo]: result.hora, status: result.status }
          : pedido
      )));
      setRpks(await obtenerRpks());
    } catch (error) {
      setErrorHora(
        error instanceof Error ? error.message : 'No se pudo actualizar la hora.'
      );
    } finally {
      setRpkActualizando('');
    }
  };

  const iniciarRpk = async (event) => {
    event.preventDefault();

    const valorAsignado = new FormData(event.currentTarget).get('asignado');
    const asignado = typeof valorAsignado === 'string' ? valorAsignado.trim() : '';

    if (!asignado) {
      setErrorInicio('Ingresa tu nombre.');
      return;
    }

    setRpkActualizando(rpkParaIniciar);
    setErrorInicio('');
    setErrorHora('');

    try {
      const response = await fetch('/api/rpk/iniciar', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rpk: rpkParaIniciar, asignado }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'No se pudo iniciar el RPK.');
      }

      setRpks((currentRpks) => currentRpks.map((pedido) => (
        pedido.rpk === rpkParaIniciar
          ? { ...pedido, asignado: result.asignado, inicio: result.hora, status: result.status }
          : pedido
      )));
      setRpkParaIniciar('');

      try {
        setRpks(await obtenerRpks());
      } catch (error) {
        setErrorHora(
          error instanceof Error
            ? `El RPK se inició, pero no se pudo refrescar la lista: ${error.message}`
            : 'El RPK se inició, pero no se pudo refrescar la lista.'
        );
      }
    } catch (error) {
      setErrorInicio(
        error instanceof Error ? error.message : 'No se pudo iniciar el RPK.'
      );
    } finally {
      setRpkActualizando('');
    }
  };

  const contentApp = () => {
    switch (vista) {
      case 'Dashboard':
        return <div>Dashboard</div>;
      case 'Embarques':
        return <div>
          <main>
            <div className='header2'>
              <p>Pedidos en curso</p>
              <button
                className='Button-add'
                onClick={() => {
                  setMensajeRegistro('');
                  setMostrarFormularioRegistro(true);
                }}
              >
                Registrar
              </button>
            </div>
            <section className='rpks-section' aria-label='Pedidos en curso'>
              {cargandoRpks ? (
                <p role='status'>Cargando pedidos...</p>
              ) : errorCargaRpks ? (
                <p role='alert'>{errorCargaRpks}</p>
              ) : (
                <div className='rpk-record-list'>
                  {errorHora && <p role='alert'>{errorHora}</p>}
                  {rpks.length > 0 ? rpks.map((pedido) => (
                    <div
                      className={`rpk-record ${clasesEstadoPedido[pedido.status] ?? ''}`}
                      key={pedido.rpk}
                    >
                      <div className='rpk-record-field'>
                        <span className='rpk-record-label'>RPK</span>
                        <span className='rpk-record-value'>{pedido.rpk}</span>
                      </div>
                      <div className='rpk-record-field'>
                        <span className='rpk-record-label'>Asignado</span>
                        <span className='rpk-record-value'>{pedido.asignado ?? '—'}</span>
                      </div>
                      <div className='rpk-record-field'>
                        <span className='rpk-record-label'>Inicio</span>
                        <span className='rpk-record-value'>{pedido.inicio ?? '—'}</span>
                      </div>
                      <div className='rpk-record-field'>
                        <span className='rpk-record-label'>Fin</span>
                        <span className='rpk-record-value'>{pedido.fin ?? '—'}</span>
                      </div>
                      <div className='rpk-record-field'>
                        <span className='rpk-record-label'>Status</span>
                        <span className='rpk-record-value'>{pedido.status ?? '—'}</span>
                      </div>
                      <div className='rpk-record-actions'>
                        <button
                          className='Button-add rpk-action-button'
                          type='button'
                          onClick={() => {
                            setErrorInicio('');
                            setRpkParaIniciar(pedido.rpk);
                          }}
                          disabled={Boolean(rpkActualizando)}
                        >
                          Iniciar
                        </button>
                        <button
                          className='Button-add rpk-action-button'
                          type='button'
                          onClick={() => actualizarHora(pedido.rpk, 'fin')}
                          disabled={Boolean(rpkActualizando)}
                        >
                          Finalizar
                        </button>
                      </div>
                    </div>
                  )) : (
                    <p>No hay pedidos en curso.</p>
                  )}
                </div>
              )}
            </section>
          </main>
        </div>;
      case 'Mapa de ubicaciones':
        return <div>Mapa de ubicaciones</div>;
      default:
        return <div>Dashboard</div>;
    }
  }

  return (
    <div className="App">
      <div inert={mostrarFormularioRegistro || Boolean(rpkParaIniciar)}>
        <header className="App-header">
          <div className="App-header-title">
            <h1>PROASA Almacen</h1>
            <p>Operaciones</p>
          </div>
          <div>
            <nav className="App-nav">
              <li><button className='Button-nav' onClick={() => setVista('Dashboard')}>Dashboard</button></li>
              <li><button className='Button-nav' onClick={() => setVista('Embarques')}>Embarques</button></li>
              <li><button className='Button-nav' onClick={() => setVista('Mapa de ubicaciones')}>Mapa de ubicaciones</button></li>
            </nav>
          </div>
        </header>
        <main>
          {contentApp()}
        </main>
      </div>
      {mostrarFormularioRegistro && (
        <div className='register-overlay'>
          <form className='register-form' role='dialog' aria-modal='true' aria-label='Registrar RPK' onSubmit={registrarRpk}
          >
            <div className='register-form-row'>
              <label className='form-label' htmlFor='rpk'>RPK</label>
              <input id='rpk' name='rpk' type='text' autoFocus required />
              <button className='Button-add' type='submit' disabled={guardandoRpk}>
                {guardandoRpk ? 'Guardando...' : 'Ingresar'}
              </button>
              <button
                className='Button-close'
                type='button'
                onClick={() => setMostrarFormularioRegistro(false)}
                disabled={guardandoRpk}
              >
                Cerrar
              </button>
            </div>
            {mensajeRegistro && (
              <p className='register-message' role='status'>{mensajeRegistro}</p>
            )}
          </form>
        </div>
      )}
      {rpkParaIniciar && (
        <div className='register-overlay'>
          <form
            className='register-form'
            role='dialog'
            aria-modal='true'
            aria-label='Iniciar RPK'
            onSubmit={iniciarRpk}
          >
            <div className='register-form-row start-form-row'>
              <label className='form-label' htmlFor='asignado'>Ingresa tu nombre</label>
              <input id='asignado' name='asignado' type='text' autoFocus required />
              <button className='Button-add' type='submit' disabled={Boolean(rpkActualizando)}>
                {rpkActualizando ? 'Iniciando...' : 'Iniciar'}
              </button>
              <button
                className='Button-close'
                type='button'
                onClick={() => setRpkParaIniciar('')}
                disabled={Boolean(rpkActualizando)}
              >
                Cerrar
              </button>
            </div>
            {errorInicio && (
              <p className='register-message' role='alert'>{errorInicio}</p>
            )}
          </form>
        </div>
      )}
    </div>
  );
}

export default App;
