import React, { useState, useEffect } from 'react';
import {
  LogIn,
  Film,
  CreditCard,
  LogOut,
  User,
  Plus,
  Trash2,
  Edit,
  RefreshCw,
  Check,
  X,
  Tv,
  Play,
  ArrowLeft
} from 'lucide-react';
import './App.css';

export default function SOAClient() {
  // ==================== GENERAL STATE ====================

  const [activeTab, setActiveTab] = useState('auth');
  const [token, setToken] = useState('');
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);

  // ==================== API URLS ====================

  const AUTH_URL = 'http://localhost:8080/auth';
  const MOVIE_URL = 'http://localhost:3000/movies';
  // Billing: Docker maps host port 9090 -> container port 5000.
  const BILLING_URL =
    process.env.REACT_APP_BILLING_URL || 'http://localhost:9090/api/paypal';
  // Java SOAP service (course-service): WSDL at <SOAP_URL>?wsdl
  const SOAP_URL =
    process.env.REACT_APP_SOAP_URL || 'http://localhost:6002/movieExtra';

  // ==================== AUTH STATE ====================

  const [authForm, setAuthForm] = useState({
    username: '',
    email: '',
    password: ''
  });

  const [authMode, setAuthMode] = useState('login');

  // ==================== MOVIE STATE ====================

  const emptyMovieForm = {
    title: '',
    director: '',
    year: '',
    genre: '',
    description: '',
    posterUrl: '',
    videoUrl: ''
  };

  const [movies, setMovies] = useState([]);
  const [movieForm, setMovieForm] = useState(emptyMovieForm);
  const [editingMovie, setEditingMovie] = useState(null);

  // Watch progress (REST -> Movie-Service -> gRPC Watch-Service)
  const [history, setHistory] = useState([]);

  // ==================== SERIES VIEWING STATE ====================

  const [selectedContent, setSelectedContent] = useState(null);
  const [seasons, setSeasons] = useState([]);
  const [episodes, setEpisodes] = useState({});
  const [selectedEpisode, setSelectedEpisode] = useState(null);

  // ==================== SERIES MANAGEMENT STATE ====================

  const [seriesForm, setSeriesForm] = useState({
    title: '',
    description: '',
    genre: '',
    releaseYear: new Date().getFullYear()
  });

  const [seasonForm, setSeasonForm] = useState({
    seriesId: '',
    seasonNumber: 1,
    releaseYear: new Date().getFullYear()
  });

  const [episodeForm, setEpisodeForm] = useState({
    seasonId: '',
    episodeNumber: 1,
    title: '',
    durationMinutes: 45,
    videoUrl: ''
  });

  // ==================== BILLING STATE ====================

  const [subscription, setSubscription] = useState(null);

  // ==================== TOKEN MANAGEMENT ====================

  useEffect(() => {
    const savedToken = localStorage.getItem('jwtToken');

    if (savedToken) {
      setToken(savedToken);
    }
  }, []);

  useEffect(() => {
    if (!token) {
      setUser(null);
      return;
    }

    try {
      const payloadPart = token.split('.')[1];
      const normalizedPayload = payloadPart
        .replace(/-/g, '+')
        .replace(/_/g, '/');

      const payload = JSON.parse(atob(normalizedPayload));

      setUser({
        email: payload.sub || payload.email || '',
        role: (payload.role || 'USER').toUpperCase()
      });
    } catch (error) {
      console.error('Invalid token:', error);
      localStorage.removeItem('jwtToken');
      setToken('');
      setUser(null);
    }
  }, [token]);

  // Load movies after login or when the token changes.
  useEffect(() => {
    if (token) {
      fetchMovies();
    }
  }, [token]);

  // ==================== AUTH HANDLERS ====================

  const handleAuth = async () => {
    try {
      setLoading(true);

      const endpoint =
        authMode === 'login'
          ? `${AUTH_URL}/login`
          : `${AUTH_URL}/register`;

      const body =
        authMode === 'login'
          ? {
              email: authForm.email,
              password: authForm.password
            }
          : authForm;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });

      const data = await response.json();

      if (response.ok && data.token) {
        localStorage.setItem('jwtToken', data.token);
        setToken(data.token);

        alert(
          authMode === 'login'
            ? 'Login successful!'
            : 'Registration successful!'
        );

        setAuthForm({
          username: '',
          email: '',
          password: ''
        });
      } else {
        alert(data.error || data.message || 'Authentication failed');
      }
    } catch (error) {
      alert('Authentication failed: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('jwtToken');

    setToken('');
    setUser(null);
    setActiveTab('auth');
    setMovies([]);
    setSubscription(null);
    setSelectedContent(null);
    setSeasons([]);
    setEpisodes({});
    setSelectedEpisode(null);
    setEditingMovie(null);
    setHistory([]);
  };

  // ==================== MOVIE HANDLERS ====================

  const fetchMovies = async () => {
    try {
      setLoading(true);

      const response = await fetch(MOVIE_URL, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('jwtToken')}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setMovies(Array.isArray(data) ? data : []);
        fetchHistory();
      } else {
        const data = await response.json().catch(() => ({}));
        console.error('Fetch movies error:', data);
        alert(data.message || 'Failed to fetch movies');
      }
    } catch (error) {
      console.error(error);
      alert('Failed to fetch movies: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // ==================== WATCH PROGRESS (gRPC via Movie-Service) ====================

  const MOVIE_DURATION_SECONDS = 7200; // demo value: movies have no duration field

  const fetchHistory = async () => {
    try {
      const response = await fetch(`${MOVIE_URL}/me/history`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('jwtToken')}`
        }
      });
      if (response.ok) setHistory(await response.json());
    } catch (error) {
      console.error('History error:', error.message);
    }
  };

  const progressOf = (movieId) =>
    history.find((item) => item.content_id === movieId);

  // Simulates watching: adds `deltaSeconds` to the saved position (gRPC RecordProgress)
  const recordProgress = async (movie, deltaSeconds = 600) => {
    const current = progressOf(movie._id);
    const position = Math.min(
      (current ? current.position_seconds : 0) + deltaSeconds,
      MOVIE_DURATION_SECONDS
    );

    try {
      const response = await fetch(`${MOVIE_URL}/${movie._id}/progress`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('jwtToken')}`
        },
        body: JSON.stringify({
          positionSeconds: position,
          durationSeconds: MOVIE_DURATION_SECONDS
        })
      });

      if (response.ok) {
        fetchHistory();
      } else {
        const data = await response.json().catch(() => ({}));
        alert(data.message || `Could not save progress (${response.status})`);
      }
    } catch (error) {
      alert('Could not save progress: ' + error.message);
    }
  };

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    return `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`;
  };

  const createMovie = async () => {
    if (!movieForm.title.trim()) {
      alert('Please enter a movie title.');
      return;
    }

    try {
      setLoading(true);

      const movieData = {
        ...movieForm,
        year: movieForm.year ? Number(movieForm.year) : undefined
      };

      const response = await fetch(MOVIE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('jwtToken')}`
        },
        body: JSON.stringify(movieData)
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        alert('Movie added successfully!');
        setMovieForm(emptyMovieForm);
        await fetchMovies();
      } else {
        alert(data.message || data.error || 'Failed to create movie');
      }
    } catch (error) {
      alert('Failed to create movie: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const updateMovie = async (id) => {
    if (!editingMovie || !editingMovie.title?.trim()) {
      alert('Movie title is required.');
      return;
    }

    try {
      setLoading(true);

      const movieData = {
        ...editingMovie,
        year: editingMovie.year ? Number(editingMovie.year) : undefined
      };

      const response = await fetch(`${MOVIE_URL}/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('jwtToken')}`
        },
        body: JSON.stringify(movieData)
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        alert('Movie updated successfully!');
        setEditingMovie(null);
        await fetchMovies();
      } else {
        alert(data.message || data.error || 'Failed to update movie');
      }
    } catch (error) {
      alert('Failed to update movie: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const deleteMovie = async (id) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this movie?'
    );

    if (!confirmed) return;

    try {
      setLoading(true);

      const response = await fetch(`${MOVIE_URL}/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('jwtToken')}`
        }
      });

      if (response.ok) {
        alert('Movie deleted successfully!');
        await fetchMovies();
      } else {
        const data = await response.json().catch(() => ({}));
        alert(data.message || 'Failed to delete movie');
      }
    } catch (error) {
      alert('Failed to delete movie: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // ==================== SOAP HELPERS ====================

  const escapeXml = (value) => {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  };

  const createSoapEnvelope = (bodyContent) => {
    return `<?xml version="1.0" encoding="UTF-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"
               xmlns:mov="http://course.university.com/">
  <soap:Body>
    ${bodyContent}
  </soap:Body>
</soap:Envelope>`;
  };

  // Namespace-agnostic helpers for SOAP responses
  const parseXml = (text) => new DOMParser().parseFromString(text, 'text/xml');

  const xmlText = (node, name) =>
    node.getElementsByTagNameNS('*', name)[0]?.textContent;

  const soapFault = (xmlDoc) =>
    xmlDoc.getElementsByTagNameNS('*', 'faultstring')[0]?.textContent || null;

  // Sends a SOAP request; throws an Error with the fault message if the service rejects it.
  const callSoap = async (bodyContent) => {
    const response = await fetch(SOAP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: '' },
      body: createSoapEnvelope(bodyContent)
    });
    const xmlDoc = parseXml(await response.text());
    const fault = soapFault(xmlDoc);
    if (fault || !response.ok) {
      throw new Error(fault || `SOAP request failed (${response.status})`);
    }
    return xmlDoc;
  };

  // ==================== VIEW MOVIE OR SERIES ====================

  const viewContentDetails = async (content) => {
    setSelectedContent(content);
    setActiveTab('view');
    setSeasons([]);
    setEpisodes({});
    setSelectedEpisode(null);

    try {
      setLoading(true);

      const xmlDoc = await callSoap(`
        <mov:getSeriesByTitle>
          <title>${escapeXml(content.title)}</title>
          <token>${escapeXml(token)}</token>
        </mov:getSeriesByTitle>
      `);

      const seriesId = xmlText(xmlDoc, 'seriesId');

      if (seriesId) {
        await fetchSeasons(seriesId);
      } else {
        console.log('No SOAP series found. Showing standalone movie.');
      }
    } catch (error) {
      console.error('Error fetching series details:', error);
    } finally {
      setLoading(false);
    }
  };

  // ==================== FETCH SEASONS ====================

  const fetchSeasons = async (seriesId) => {
    try {
      const xmlDoc = await callSoap(`
        <mov:getSeasonsBySeries>
          <seriesId>${escapeXml(seriesId)}</seriesId>
          <token>${escapeXml(token)}</token>
        </mov:getSeasonsBySeries>
      `);

      const returnNodes = xmlDoc.getElementsByTagNameNS('*', 'return');
      const seasonsData = [];

      for (let i = 0; i < returnNodes.length; i++) {
        const node = returnNodes[i];
        const seasonId = xmlText(node, 'seasonId');
        const seasonNumber = xmlText(node, 'seasonNumber');

        if (seasonId && seasonNumber) {
          seasonsData.push({ seasonId, seasonNumber });
          await fetchEpisodes(seasonId);
        }
      }

      setSeasons(seasonsData);
    } catch (error) {
      console.error('Error fetching seasons:', error);
    }
  };

  // ==================== FETCH EPISODES ====================

  const fetchEpisodes = async (seasonId) => {
    try {
      const xmlDoc = await callSoap(`
        <mov:getEpisodesBySeason>
          <seasonId>${escapeXml(seasonId)}</seasonId>
          <token>${escapeXml(token)}</token>
        </mov:getEpisodesBySeason>
      `);

      const returnNodes = xmlDoc.getElementsByTagNameNS('*', 'return');
      const episodesData = [];

      for (let i = 0; i < returnNodes.length; i++) {
        const node = returnNodes[i];
        episodesData.push({
          episodeId: xmlText(node, 'episodeId'),
          episodeNumber: xmlText(node, 'episodeNumber'),
          title: xmlText(node, 'title'),
          durationMinutes: xmlText(node, 'durationMinutes'),
          videoUrl: xmlText(node, 'videoUrl')
        });
      }

      setEpisodes((previous) => ({
        ...previous,
        [seasonId]: episodesData
      }));
    } catch (error) {
      console.error('Error fetching episodes:', error);
    }
  };

  // ==================== CREATE SERIES ====================

  const createSeries = async () => {
    try {
      setLoading(true);

      await callSoap(`
        <mov:addSeries>
          <title>${escapeXml(seriesForm.title)}</title>
          <description>${escapeXml(seriesForm.description)}</description>
          <genre>${escapeXml(seriesForm.genre)}</genre>
          <releaseYear>${escapeXml(seriesForm.releaseYear)}</releaseYear>
          <token>${escapeXml(token)}</token>
        </mov:addSeries>
      `);

      alert('Series added successfully!');
      setSeriesForm({
        title: '',
        description: '',
        genre: '',
        releaseYear: new Date().getFullYear()
      });
    } catch (error) {
      alert('Failed to create series: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // ==================== CREATE SEASON ====================

  const createSeason = async () => {
    try {
      setLoading(true);

      await callSoap(`
        <mov:addSeason>
          <seriesId>${escapeXml(seasonForm.seriesId)}</seriesId>
          <seasonNumber>${escapeXml(seasonForm.seasonNumber)}</seasonNumber>
          <releaseYear>${escapeXml(seasonForm.releaseYear)}</releaseYear>
          <token>${escapeXml(token)}</token>
        </mov:addSeason>
      `);

      alert('Season added successfully!');
      setSeasonForm({
        seriesId: '',
        seasonNumber: 1,
        releaseYear: new Date().getFullYear()
      });
    } catch (error) {
      alert('Failed to create season: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // ==================== CREATE EPISODE ====================

  const createEpisode = async () => {
    try {
      setLoading(true);

      await callSoap(`
        <mov:addEpisode>
          <seasonId>${escapeXml(episodeForm.seasonId)}</seasonId>
          <episodeNumber>${escapeXml(episodeForm.episodeNumber)}</episodeNumber>
          <title>${escapeXml(episodeForm.title)}</title>
          <durationMinutes>${escapeXml(episodeForm.durationMinutes)}</durationMinutes>
          <videoUrl>${escapeXml(episodeForm.videoUrl)}</videoUrl>
          <token>${escapeXml(token)}</token>
        </mov:addEpisode>
      `);

      alert('Episode added successfully!');
      setEpisodeForm({
        seasonId: '',
        episodeNumber: 1,
        title: '',
        durationMinutes: 45,
        videoUrl: ''
      });
    } catch (error) {
      alert('Failed to create episode: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // ==================== BILLING HANDLERS ====================

  const checkSubscription = async () => {
    try {
      setLoading(true);

      const response = await fetch(
        `${BILLING_URL}/check-subscription`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'X-Partner-Email': user?.email || ''
          }
        }
      );

      if (response.ok) {
        const data = await response.json();
        setSubscription(data);
      } else {
        alert('Failed to check subscription');
      }
    } catch (error) {
      alert('Failed to check subscription: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const createSubscription = async (planName) => {
    try {
      setLoading(true);

      const response = await fetch(
        `${BILLING_URL}/create-order`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Partner-Email': user?.email || ''
          },
          body: JSON.stringify({
            plan: planName
          })
        }
      );

      const data = await response.json();

      if (response.ok) {
        if (data.alreadyPaid) {
          alert(data.message || 'You already have an active subscription.');
          await checkSubscription();
        } else if (data.approvalUrl) {
          window.open(
            data.approvalUrl,
            '_blank',
            'width=600,height=700'
          );

          alert(
            'PayPal window opened. Complete the payment, then check your subscription status.'
          );
        } else {
          alert(data.message || 'Subscription request completed.');
        }
      } else {
        alert(data.message || 'Failed to create subscription');
      }
    } catch (error) {
      alert('Failed to create subscription: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // ==================== AUTH PAGE ====================

  const renderAuth = () => (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <div className="auth-icon">
            <User size={40} />
          </div>

          <h2>
            {authMode === 'login' ? 'Welcome Back' : 'Create Account'}
          </h2>

          <p>
            Please {authMode === 'login' ? 'sign in' : 'register'} to continue
          </p>
        </div>

        <div className="auth-form">
          {authMode === 'register' && (
            <div className="form-group">
              <label>Username</label>
              <input
                type="text"
                placeholder="Enter username"
                value={authForm.username}
                onChange={(e) =>
                  setAuthForm({
                    ...authForm,
                    username: e.target.value
                  })
                }
              />
            </div>
          )}

          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              placeholder="Enter email"
              value={authForm.email}
              onChange={(e) =>
                setAuthForm({
                  ...authForm,
                  email: e.target.value
                })
              }
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              placeholder="Enter password"
              value={authForm.password}
              onChange={(e) =>
                setAuthForm({
                  ...authForm,
                  password: e.target.value
                })
              }
            />
          </div>

          <button
            onClick={handleAuth}
            disabled={loading}
            className="btn btn-primary btn-large"
          >
            {loading ? (
              <>
                <RefreshCw className="spin" size={18} />
                Processing...
              </>
            ) : (
              <>
                <LogIn size={18} />
                {authMode === 'login' ? 'Sign In' : 'Sign Up'}
              </>
            )}
          </button>

          <div className="auth-toggle">
            {authMode === 'login'
              ? "Don't have an account? "
              : 'Already have an account? '}

            <span
              onClick={() =>
                setAuthMode(
                  authMode === 'login' ? 'register' : 'login'
                )
              }
            >
              {authMode === 'login' ? 'Sign Up' : 'Sign In'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  // ==================== MOVIES PAGE ====================

  const renderMovies = () => (
    <div className="content-wrapper">

      {/* ADMIN: ADD MOVIE FORM */}

      {user?.role === 'ADMIN' && (
        <div className="card">
          <div className="card-header">
            <h2>
              <Plus size={24} /> Add New Movie
            </h2>
          </div>

          <div className="card-body">
            <div className="form-grid">

              <div className="form-group">
                <label>Movie Title *</label>
                <input
                  type="text"
                  placeholder="Movie title"
                  value={movieForm.title}
                  onChange={(e) =>
                    setMovieForm({
                      ...movieForm,
                      title: e.target.value
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>Director</label>
                <input
                  type="text"
                  placeholder="Director name"
                  value={movieForm.director}
                  onChange={(e) =>
                    setMovieForm({
                      ...movieForm,
                      director: e.target.value
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>Release Year</label>
                <input
                  type="number"
                  placeholder="2026"
                  value={movieForm.year}
                  onChange={(e) =>
                    setMovieForm({
                      ...movieForm,
                      year: e.target.value
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>Genre</label>
                <input
                  type="text"
                  placeholder="Action, Drama, Comedy..."
                  value={movieForm.genre}
                  onChange={(e) =>
                    setMovieForm({
                      ...movieForm,
                      genre: e.target.value
                    })
                  }
                />
              </div>

              <div className="form-group full-width">
                <label>Description</label>
                <textarea
                  placeholder="Movie description"
                  value={movieForm.description}
                  onChange={(e) =>
                    setMovieForm({
                      ...movieForm,
                      description: e.target.value
                    })
                  }
                />
              </div>

              <div className="form-group full-width">
                <label>Poster Image URL</label>
                <input
                  type="url"
                  placeholder="https://example.com/poster.jpg"
                  value={movieForm.posterUrl}
                  onChange={(e) =>
                    setMovieForm({
                      ...movieForm,
                      posterUrl: e.target.value
                    })
                  }
                />
              </div>

              <div className="form-group full-width">
                <label>Video URL</label>
                <input
                  type="url"
                  placeholder="https://example.com/movie.mp4"
                  value={movieForm.videoUrl}
                  onChange={(e) =>
                    setMovieForm({
                      ...movieForm,
                      videoUrl: e.target.value
                    })
                  }
                />
                <small>
                  Use a direct video URL, such as an MP4 file, that you own
                  or are authorized to stream.
                </small>
              </div>

            </div>

            <button
              onClick={createMovie}
              disabled={loading}
              className="btn btn-success"
            >
              <Plus size={18} /> Add Movie
            </button>
          </div>
        </div>
      )}

      {/* MOVIE COLLECTION */}

      <div className="card">
        <div className="card-header space-between">
          <h2>
            <Film size={24} /> Movies & Series Collection
          </h2>

          <button
            onClick={fetchMovies}
            disabled={loading}
            className="btn btn-primary"
          >
            <RefreshCw
              className={loading ? 'spin' : ''}
              size={18}
            />
            Refresh
          </button>
        </div>

        <div className="card-body">
          {movies.length === 0 ? (
            <div className="empty-state">
              <Film size={48} />
              <p>No content found</p>
              <small>Click refresh to load content</small>
            </div>
          ) : (
            <>
              {history.some((h) => !h.completed && movies.some((m) => m._id === h.content_id)) && (
                <div style={{ marginBottom: '1.5rem' }}>
                  <h3 style={{ marginBottom: '0.75rem' }}>
                    <Play size={18} /> Continue watching (gRPC)
                  </h3>
                  <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    {history
                      .filter((h) => !h.completed)
                      .map((h) => {
                        const movie = movies.find((m) => m._id === h.content_id);
                        if (!movie) return null;
                        const pct = h.duration_seconds
                          ? Math.round((h.position_seconds / h.duration_seconds) * 100)
                          : 0;
                        return (
                          <div key={h.content_id} className="movie-card" style={{ minWidth: 220 }}>
                            <div className="movie-info">
                              <h3>{movie.title}</h3>
                              <small>
                                {formatTime(h.position_seconds)} / {formatTime(h.duration_seconds)} ({pct}%)
                              </small>
                              <div style={{ background: '#ddd', borderRadius: 4, height: 6, margin: '6px 0' }}>
                                <div style={{ width: pct + '%', height: 6, borderRadius: 4, background: '#2f6fbf' }} />
                              </div>
                            </div>
                            <div className="movie-actions">
                              <button
                                onClick={() => viewContentDetails(movie)}
                                className="btn btn-sm btn-primary"
                                style={{ flex: 1 }}
                              >
                                <Play size={16} /> Resume
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

            <div className="movie-grid">
              {movies.map((movie) => (
                <div key={movie._id} className="movie-card">

                  {user?.role === 'ADMIN' &&
                  editingMovie?._id === movie._id ? (

                    /* ADMIN: EDIT MOVIE */

                    <div className="edit-form">
                      <input
                        type="text"
                        placeholder="Title"
                        value={editingMovie.title || ''}
                        onChange={(e) =>
                          setEditingMovie({
                            ...editingMovie,
                            title: e.target.value
                          })
                        }
                        className="edit-input"
                      />

                      <input
                        type="text"
                        placeholder="Director"
                        value={editingMovie.director || ''}
                        onChange={(e) =>
                          setEditingMovie({
                            ...editingMovie,
                            director: e.target.value
                          })
                        }
                        className="edit-input"
                      />

                      <input
                        type="number"
                        placeholder="Year"
                        value={editingMovie.year || ''}
                        onChange={(e) =>
                          setEditingMovie({
                            ...editingMovie,
                            year: e.target.value
                          })
                        }
                        className="edit-input"
                      />

                      <input
                        type="text"
                        placeholder="Genre"
                        value={editingMovie.genre || ''}
                        onChange={(e) =>
                          setEditingMovie({
                            ...editingMovie,
                            genre: e.target.value
                          })
                        }
                        className="edit-input"
                      />

                      <textarea
                        placeholder="Description"
                        value={editingMovie.description || ''}
                        onChange={(e) =>
                          setEditingMovie({
                            ...editingMovie,
                            description: e.target.value
                          })
                        }
                        className="edit-input"
                      />

                      <input
                        type="url"
                        placeholder="Poster URL"
                        value={editingMovie.posterUrl || ''}
                        onChange={(e) =>
                          setEditingMovie({
                            ...editingMovie,
                            posterUrl: e.target.value
                          })
                        }
                        className="edit-input"
                      />

                      <input
                        type="url"
                        placeholder="Video URL"
                        value={editingMovie.videoUrl || ''}
                        onChange={(e) =>
                          setEditingMovie({
                            ...editingMovie,
                            videoUrl: e.target.value
                          })
                        }
                        className="edit-input"
                      />

                      <div className="edit-actions">
                        <button
                          onClick={() => updateMovie(movie._id)}
                          className="btn btn-sm btn-success"
                          disabled={loading}
                        >
                          <Check size={16} /> Save
                        </button>

                        <button
                          onClick={() => setEditingMovie(null)}
                          className="btn btn-sm btn-secondary"
                        >
                          <X size={16} /> Cancel
                        </button>
                      </div>
                    </div>

                  ) : (

                    /* MOVIE CARD */

                    <>
                      {movie.posterUrl ? (
                        <img
                          src={movie.posterUrl}
                          alt={`${movie.title} poster`}
                          className="movie-poster"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="movie-poster-placeholder">
                          <Film size={48} />
                        </div>
                      )}

                      <div className="movie-info">
                        <h3>{movie.title}</h3>

                        {movie.director && (
                          <p className="movie-director">
                            🎬 {movie.director}
                          </p>
                        )}

                        <div className="movie-meta">
                          {movie.year && (
                            <span className="badge">
                              {movie.year}
                            </span>
                          )}

                          {movie.genre && (
                            <span className="badge badge-genre">
                              {movie.genre}
                            </span>
                          )}
                        </div>

                        {movie.description && (
                          <p className="movie-description">
                            {movie.description}
                          </p>
                        )}
                      </div>

                      {progressOf(movie._id) && (
                        <small style={{ display: 'block', margin: '4px 0' }}>
                          {progressOf(movie._id).completed
                            ? 'Watched'
                            : `Stopped at ${formatTime(progressOf(movie._id).position_seconds)}`}
                        </small>
                      )}

                      <div className="movie-actions">
                        <button
                          onClick={() => viewContentDetails(movie)}
                          className="btn btn-sm btn-primary"
                          style={{ flex: 1 }}
                        >
                          <Play size={16} />{' '}
                          {progressOf(movie._id) && !progressOf(movie._id).completed
                            ? 'Continue'
                            : 'Watch'}
                        </button>

                        <button
                          onClick={() => recordProgress(movie)}
                          className="btn btn-sm btn-secondary"
                          title="Simulate watching 10 more minutes (gRPC RecordProgress)"
                        >
                          +10 min
                        </button>

                        {user?.role === 'ADMIN' && (
                          <>
                            <button
                              onClick={() => setEditingMovie({ ...movie })}
                              className="btn-icon btn-icon-primary"
                              title="Edit"
                            >
                              <Edit size={16} />
                            </button>

                            <button
                              onClick={() => deleteMovie(movie._id)}
                              className="btn-icon btn-icon-danger"
                              title="Delete"
                            >
                              <Trash2 size={16} />
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
            </>
          )}
        </div>
      </div>
    </div>
  );

  // ==================== MOVIE / SERIES WATCH PAGE ====================

  const renderContentView = () => (
    <div className="content-wrapper">

      <button
        onClick={() => {
          setActiveTab('movies');
          setSelectedContent(null);
          setSeasons([]);
          setEpisodes({});
          setSelectedEpisode(null);
        }}
        className="btn btn-secondary"
      >
        <ArrowLeft size={18} /> Back to Browse
      </button>

      {selectedContent && (
        <div className="card">
          <div className="card-header">
            <h2>{selectedContent.title}</h2>
          </div>

          <div className="card-body">
            <div
              className="movie-meta"
              style={{ marginBottom: '1rem' }}
            >
              {selectedContent.year && (
                <span className="badge">
                  {selectedContent.year}
                </span>
              )}

              {selectedContent.genre && (
                <span className="badge badge-genre">
                  {selectedContent.genre}
                </span>
              )}

              {selectedContent.director && (
                <span style={{ marginLeft: '1rem' }}>
                  Director: {selectedContent.director}
                </span>
              )}
            </div>

            {selectedContent.description && (
              <p>{selectedContent.description}</p>
            )}
          </div>
        </div>
      )}

      {/* STANDALONE MOVIE PLAYER */}

      {selectedContent &&
        !selectedEpisode &&
        seasons.length === 0 &&
        selectedContent.videoUrl && (
          <div className="card">
            <div
              className="card-body"
              style={{ background: '#000', padding: 0 }}
            >
              <video
                controls
                autoPlay
                playsInline
                style={{
                  width: '100%',
                  maxHeight: '75vh',
                  borderRadius: '15px'
                }}
                src={selectedContent.videoUrl}
                key={selectedContent.videoUrl}
              >
                Your browser does not support the video tag.
              </video>
            </div>
          </div>
        )}

      {/* EPISODE PLAYER */}

      {selectedEpisode && (
        <div className="card">
          <div
            className="card-body"
            style={{ background: '#000', padding: 0 }}
          >
            <video
              controls
              autoPlay
              playsInline
              style={{
                width: '100%',
                maxHeight: '75vh',
                borderRadius: '15px'
              }}
              src={selectedEpisode.videoUrl}
              key={selectedEpisode.videoUrl}
            >
              Your browser does not support the video tag.
            </video>
          </div>

          <div className="card-body">
            <h3>
              Episode {selectedEpisode.episodeNumber}:{' '}
              {selectedEpisode.title}
            </h3>

            <p>
              Duration: {selectedEpisode.durationMinutes} minutes
            </p>
          </div>
        </div>
      )}

      {/* SERIES SEASONS AND EPISODES */}

      {seasons.length > 0 ? (
        <div className="content-wrapper">
          {seasons.map((season) => (
            <div key={season.seasonId} className="card">
              <div className="card-header">
                <h2>Season {season.seasonNumber}</h2>
              </div>

              <div className="card-body">
                {episodes[season.seasonId]?.length > 0 ? (
                  <div className="movie-grid">
                    {episodes[season.seasonId].map((episode) => (
                      <div
                        key={episode.episodeId}
                        className="movie-card"
                      >
                        <div className="movie-info">
                          <h3>
                            Episode {episode.episodeNumber}
                          </h3>

                          <p className="movie-director">
                            {episode.title}
                          </p>

                          <div className="movie-meta">
                            <span className="badge">
                              {episode.durationMinutes} min
                            </span>
                          </div>
                        </div>

                        <button
                          onClick={() => setSelectedEpisode(episode)}
                          className="btn btn-primary"
                          style={{
                            width: '100%',
                            marginTop: '1rem'
                          }}
                        >
                          <Play size={16} /> Watch Episode
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <Tv size={48} />
                    <p>No episodes available</p>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        selectedContent &&
        !selectedContent.videoUrl &&
        !selectedEpisode && (
          <div className="card">
            <div className="card-body">
              <div className="empty-state">
                <Tv size={48} />
                <p>No video available</p>
                <small>
                  This content does not have a video URL yet.
                </small>
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );

  // ==================== SERIES MANAGEMENT PAGE ====================

  const renderSeriesManagement = () => (
    <div className="content-wrapper">
      {user?.role === 'ADMIN' ? (
        <>
          {/* ADD SERIES */}

          <div className="card">
            <div className="card-header">
              <h2>
                <Plus size={24} /> Add TV Series
              </h2>
            </div>

            <div className="card-body">
              <div className="form-grid">
                <div className="form-group">
                  <label>Series Title</label>
                  <input
                    type="text"
                    placeholder="Series name"
                    value={seriesForm.title}
                    onChange={(e) =>
                      setSeriesForm({
                        ...seriesForm,
                        title: e.target.value
                      })
                    }
                  />
                </div>

                <div className="form-group">
                  <label>Genre</label>
                  <input
                    type="text"
                    placeholder="Drama, Comedy..."
                    value={seriesForm.genre}
                    onChange={(e) =>
                      setSeriesForm({
                        ...seriesForm,
                        genre: e.target.value
                      })
                    }
                  />
                </div>

                <div className="form-group">
                  <label>Release Year</label>
                  <input
                    type="number"
                    value={seriesForm.releaseYear}
                    onChange={(e) =>
                      setSeriesForm({
                        ...seriesForm,
                        releaseYear: e.target.value
                      })
                    }
                  />
                </div>

                <div className="form-group full-width">
                  <label>Description</label>
                  <textarea
                    placeholder="Series description"
                    value={seriesForm.description}
                    onChange={(e) =>
                      setSeriesForm({
                        ...seriesForm,
                        description: e.target.value
                      })
                    }
                  />
                </div>
              </div>

              <button
                onClick={createSeries}
                disabled={loading}
                className="btn btn-success"
              >
                <Plus size={18} /> Create Series
              </button>
            </div>
          </div>

          {/* ADD SEASON */}

          <div className="card">
            <div className="card-header">
              <h2>
                <Plus size={24} /> Add Season
              </h2>
            </div>

            <div className="card-body">
              <div className="form-grid">
                <div className="form-group">
                  <label>Series ID</label>
                  <input
                    type="text"
                    placeholder="Series ID"
                    value={seasonForm.seriesId}
                    onChange={(e) =>
                      setSeasonForm({
                        ...seasonForm,
                        seriesId: e.target.value
                      })
                    }
                  />
                </div>

                <div className="form-group">
                  <label>Season Number</label>
                  <input
                    type="number"
                    value={seasonForm.seasonNumber}
                    onChange={(e) =>
                      setSeasonForm({
                        ...seasonForm,
                        seasonNumber: e.target.value
                      })
                    }
                  />
                </div>

                <div className="form-group">
                  <label>Release Year</label>
                  <input
                    type="number"
                    value={seasonForm.releaseYear}
                    onChange={(e) =>
                      setSeasonForm({
                        ...seasonForm,
                        releaseYear: e.target.value
                      })
                    }
                  />
                </div>
              </div>

              <button
                onClick={createSeason}
                disabled={loading}
                className="btn btn-success"
              >
                <Plus size={18} /> Create Season
              </button>
            </div>
          </div>

          {/* ADD EPISODE */}

          <div className="card">
            <div className="card-header">
              <h2>
                <Plus size={24} /> Add Episode
              </h2>
            </div>

            <div className="card-body">
              <div className="form-grid">
                <div className="form-group">
                  <label>Season ID</label>
                  <input
                    type="text"
                    placeholder="Season ID"
                    value={episodeForm.seasonId}
                    onChange={(e) =>
                      setEpisodeForm({
                        ...episodeForm,
                        seasonId: e.target.value
                      })
                    }
                  />
                </div>

                <div className="form-group">
                  <label>Episode Number</label>
                  <input
                    type="number"
                    value={episodeForm.episodeNumber}
                    onChange={(e) =>
                      setEpisodeForm({
                        ...episodeForm,
                        episodeNumber: e.target.value
                      })
                    }
                  />
                </div>

                <div className="form-group">
                  <label>Episode Title</label>
                  <input
                    type="text"
                    placeholder="Episode name"
                    value={episodeForm.title}
                    onChange={(e) =>
                      setEpisodeForm({
                        ...episodeForm,
                        title: e.target.value
                      })
                    }
                  />
                </div>

                <div className="form-group">
                  <label>Duration (minutes)</label>
                  <input
                    type="number"
                    value={episodeForm.durationMinutes}
                    onChange={(e) =>
                      setEpisodeForm({
                        ...episodeForm,
                        durationMinutes: e.target.value
                      })
                    }
                  />
                </div>

                <div className="form-group full-width">
                  <label>Video URL</label>
                  <input
                    type="url"
                    placeholder="https://example.com/video.mp4"
                    value={episodeForm.videoUrl}
                    onChange={(e) =>
                      setEpisodeForm({
                        ...episodeForm,
                        videoUrl: e.target.value
                      })
                    }
                  />
                </div>
              </div>

              <button
                onClick={createEpisode}
                disabled={loading}
                className="btn btn-success"
              >
                <Plus size={18} /> Create Episode
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="card">
          <div className="card-body">
            <div className="empty-state">
              <X size={48} />
              <p>Admin Access Required</p>
              <small>
                Only administrators can manage series content.
              </small>
            </div>
          </div>
        </div>
      )}

      {/* SERVICE INFORMATION */}

      <div className="card">
        <div className="card-header">
          <h2>
            <Tv size={24} /> Series Management Service
          </h2>
        </div>

        <div className="card-body">
          <div className="info-box">
            <h3>📡 Service Information</h3>

            <p>
              This service uses SOAP protocol to manage TV series,
              seasons, and episodes in the database.
            </p>

            <div className="info-details">
              <div className="info-item">
                <strong>Protocol:</strong> SOAP/XML
              </div>

              <div className="info-item">
                <strong>Database:</strong> PostgreSQL
              </div>

              <div className="info-item">
                <strong>Endpoints:</strong> addSeries, addSeason,
                addEpisode, getSeriesByTitle, getSeasonsBySeries,
                getEpisodesBySeason
              </div>

              <div className="info-item">
                <strong>WSDL:</strong>{' '}
                <code>{SOAP_URL}?wsdl</code>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // ==================== BILLING PAGE ====================

  const renderBilling = () => (
    <div className="content-wrapper">
      <div className="card">
        <div className="card-header space-between">
          <h2>
            <CreditCard size={24} /> Subscription Status
          </h2>

          <button
            onClick={checkSubscription}
            disabled={loading}
            className="btn btn-primary"
          >
            <RefreshCw
              className={loading ? 'spin' : ''}
              size={18}
            />
            Check Status
          </button>
        </div>

        <div className="card-body">
          {subscription ? (
            <div
              className={`subscription-status ${
                subscription.hasPaid ? 'active' : 'inactive'
              }`}
            >
              <div className="status-icon">
                {subscription.hasPaid ? (
                  <Check size={32} />
                ) : (
                  <X size={32} />
                )}
              </div>

              <div className="status-info">
                <h3>{subscription.status}</h3>

                {subscription.hasPaid ? (
                  <>
                    <p className="plan-name">
                      Plan: {subscription.plan}
                    </p>

                    <p className="expiry">
                      Expires:{' '}
                      {subscription.endDate
                        ? new Date(
                            subscription.endDate
                          ).toLocaleDateString()
                        : 'Not available'}
                    </p>
                  </>
                ) : (
                  <p>{subscription.message}</p>
                )}
              </div>
            </div>
          ) : (
            <div className="empty-state">
              <CreditCard size={48} />
              <p>Check your subscription status</p>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2>💳 Available Plans</h2>
        </div>

        <div className="card-body">
          <div className="pricing-grid">
            {[
              {
                name: '1 month',
                price: '$5.00',
                duration: 'Monthly'
              },
              {
                name: '3 months',
                price: '$12.00',
                duration: 'Quarterly',
                popular: true
              },
              {
                name: '1 year',
                price: '$40.00',
                duration: 'Yearly'
              }
            ].map((plan) => (
              <div
                key={plan.name}
                className={`pricing-card ${
                  plan.popular ? 'popular' : ''
                }`}
              >
                {plan.popular && (
                  <div className="popular-badge">
                    Most Popular
                  </div>
                )}

                <div className="pricing-header">
                  <h3>{plan.duration}</h3>
                  <div className="price">{plan.price}</div>
                  <p className="period">{plan.name}</p>
                </div>

                <button
                  onClick={() => createSubscription(plan.name)}
                  disabled={loading}
                  className="btn btn-primary btn-large"
                >
                  Subscribe Now
                </button>
              </div>
            ))}
          </div>

          <div className="payment-info">
            <p>💳 Payments processed securely through PayPal</p>
            <p>🔒 Sandbox mode for testing</p>
          </div>
        </div>
      </div>
    </div>
  );

  // ==================== MAIN APP ====================

  return (
    <>
      <div className="app-header">
        <div className="header-content">
          <div className="logo">🎬 SOA Services</div>

          {user && (
            <div className="user-info">
              <div className="user-details">
                <div className="user-email">
                  {user.email}
                </div>

                <div className="user-role">
                  {user.role}
                </div>
              </div>

              <button
                onClick={handleLogout}
                className="btn btn-danger"
              >
                <LogOut size={18} /> Logout
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="main-container">
        {!token ? (
          renderAuth()
        ) : (
          <>
            {activeTab !== 'view' && (
              <div className="tabs">
                <div className="tab-buttons">
                  <button
                    onClick={() => setActiveTab('movies')}
                    className={`tab-button ${
                      activeTab === 'movies' ? 'active' : ''
                    }`}
                  >
                    <Film size={20} />
                    Browse Content
                  </button>

                  {user?.role === 'ADMIN' && (
                    <button
                      onClick={() => setActiveTab('manage')}
                      className={`tab-button ${
                        activeTab === 'manage' ? 'active' : ''
                      }`}
                    >
                      <Tv size={20} />
                      Manage Series
                    </button>
                  )}

                  <button
                    onClick={() => setActiveTab('billing')}
                    className={`tab-button ${
                      activeTab === 'billing' ? 'active' : ''
                    }`}
                  >
                    <CreditCard size={20} />
                    Billing
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'movies' && renderMovies()}

            {activeTab === 'manage' &&
              renderSeriesManagement()}

            {activeTab === 'view' &&
              renderContentView()}

            {activeTab === 'billing' &&
              renderBilling()}
          </>
        )}
      </div>
    </>
  );
}