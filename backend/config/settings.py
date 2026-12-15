"""
Django settings for SkillSwap.
Configuration is read from environment variables so the same code runs in
development and production. See docs/setup-guide.md for every variable.
"""
import os
from pathlib import Path
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv
from corsheaders.defaults import default_headers

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BASE_DIR / '.env'
load_dotenv(dotenv_path=ENV_FILE,  override=True)

SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY', '').strip()
if not SECRET_KEY or SECRET_KEY == '':
    raise ImproperlyConfigured(
        'DJANGO_SECRET_KEY must be set to a unique secret value, not the example placeholder.')
DEBUG = os.environ.get('DJANGO_DEBUG', 'false').lower() == 'true'
FRONTEND_URL = os.environ.get('FRONTEND_URL', 'http://localhost:5173').rstrip('/')
PASSWORD_RESET_TIMEOUT = int(os.environ.get('PASSWORD_RESET_TIMEOUT', '1800'))
if PASSWORD_RESET_TIMEOUT < 1:
    raise ImproperlyConfigured('PASSWORD_RESET_TIMEOUT must be a positive number of seconds.')
EMAIL_BACKEND = os.environ.get(
    'EMAIL_BACKEND',
    'django.core.mail.backends.console.EmailBackend' if DEBUG
    else 'django.core.mail.backends.smtp.EmailBackend')
EMAIL_HOST = os.environ.get('EMAIL_HOST', '127.0.0.1')
EMAIL_PORT = int(os.environ.get('EMAIL_PORT', '1025'))
EMAIL_HOST_USER = os.environ.get('EMAIL_HOST_USER', '')
EMAIL_HOST_PASSWORD = os.environ.get('EMAIL_HOST_PASSWORD', '')
EMAIL_USE_TLS = os.environ.get('EMAIL_USE_TLS', 'false').lower() == 'true'
EMAIL_USE_SSL = os.environ.get('EMAIL_USE_SSL', 'false').lower() == 'true'
DEFAULT_FROM_EMAIL = os.environ.get('DEFAULT_FROM_EMAIL', 'SkillSwap <no-reply@localhost>')
CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.environ.get(
        'DJANGO_CORS_ALLOWED_ORIGINS', 'http://localhost:5173').split(',')
    if origin.strip()
]
CORS_ALLOW_HEADERS = [*default_headers, 'x-confirm-action']
ALLOWED_HOSTS = os.environ.get('DJANGO_ALLOWED_HOSTS', 'localhost,127.0.0.1').split(',')

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'rest_framework',
    'rest_framework.authtoken',
    'core',
    'ai',
    'workspaces',
    'corsheaders',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    "corsheaders.middleware.CorsMiddleware",
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'

# Database: DB_BACKEND=mysql matches the ERD. Use DB_BACKEND=sqlite to try
# the project without installing MySQL.
DB_BACKEND = os.environ.get('DB_BACKEND', 'mysql').lower()
if DB_BACKEND == 'sqlite':
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
        }
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.mysql',
            'NAME': os.environ.get('DB_NAME', 'skillswap'),
            'USER': os.environ.get('DB_USER', 'root'),
            'PASSWORD': os.environ.get('DB_PASSWORD', ''),
            'HOST': os.environ.get('DB_HOST', '127.0.0.1'),
            'PORT': os.environ.get('DB_PORT', '3306'),
            # Reuse connections between requests: a fresh TCP handshake per
            # request is pure latency overhead against local MySQL.
            'CONN_MAX_AGE': int(os.environ.get('DB_CONN_MAX_AGE', '60')),
            'OPTIONS': {
                'charset': 'utf8mb4',
                'init_command': "SET sql_mode='STRICT_TRANS_TABLES'",
            },
        }
    }

AUTH_USER_MODEL = 'core.User'
# ModelBackend deliberately hashes a dummy password when the username does
# not exist, keeping that failure path close to an incorrect-password check.
AUTHENTICATION_BACKENDS = ['django.contrib.auth.backends.ModelBackend']

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
     'OPTIONS': {'min_length': 8}},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

LANGUAGE_CODE = 'en-us'
TIME_ZONE = os.environ.get('DJANGO_TIME_ZONE', 'Asia/Manila')
USE_I18N = True
USE_TZ = True

STATIC_URL = 'static/'
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework.authentication.TokenAuthentication',
        'rest_framework.authentication.SessionAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
    # Abuse protection: registration and token login use the tighter 'auth'
    # scope (credential stuffing defense), everything else the general rates.
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        # StrictMode intentionally replays mount effects in the Vite dev UI;
        # allow room for those duplicate reads without weakening production.
        'anon': os.environ.get('API_ANON_RATE', '120/min' if DEBUG else '30/min'),
        'user': os.environ.get('API_USER_RATE', '600/min' if DEBUG else '120/min'),
        'auth': '10/min',
        'password_reset': '5/hour',
        # Each AI call costs money and holds a worker for up to
        # AI_TIMEOUT seconds, so it gets the tightest scope.
        'ai': os.environ.get('AI_RATE', '10/min'),
    },
}

# Placeholder embedding pipeline. Set EMBEDDING_API_URL to a real AI text
# embedding endpoint to replace the offline vectorizer (docs/architecture.md).
EMBEDDING_API_URL = os.environ.get('EMBEDDING_API_URL', '')
EMBEDDING_DIM = int(os.environ.get('EMBEDDING_DIM', '64'))
RECOMMENDATION_LIMIT = int(os.environ.get('RECOMMENDATION_LIMIT', '20'))
# How long cached recommendations stay fresh before a read recomputes them.
RECOMMENDATION_REFRESH_TTL = int(os.environ.get('RECOMMENDATION_REFRESH_TTL', '60'))

# AI module (app `ai`): an OpenAI-compatible chat and embeddings API. Empty
# AI_API_KEY = AI features off (status endpoint reports it, calls get 503).
# AI_BASE_URL works with OpenAI, Groq, OpenRouter, Gemini's compatible
# endpoint, or a local Ollama (http://127.0.0.1:11434/v1).
AI_API_KEY = os.environ.get('AI_API_KEY', '')
AI_BASE_URL = os.environ.get('AI_BASE_URL', 'https://api.openai.com/v1')
AI_MODEL = os.environ.get('AI_MODEL', 'gpt-4o-mini')
# Empty = embeddings keep using EMBEDDING_API_URL or the offline vectorizer.
AI_EMBEDDING_MODEL = os.environ.get('AI_EMBEDDING_MODEL', '')
AI_TIMEOUT = int(os.environ.get('AI_TIMEOUT', '20'))
# When true (default), an unavailable provider or a reply that keeps
# failing the guardrails is answered by the deterministic mock assistant
# instead of an error (docs/architecture.md, AI failure modes).
AI_MOCK_FALLBACK = os.environ.get('AI_MOCK_FALLBACK', 'true').lower() == 'true'
AI_MAX_TOKENS = int(os.environ.get('AI_MAX_TOKENS', '400'))
AI_MAX_COMPLETION_TOKENS = int(os.environ.get('AI_MAX_COMPLETION_TOKENS', '1200'))
AI_MAX_OUTPUT_CHARS = int(os.environ.get('AI_MAX_OUTPUT_CHARS', '1500'))
# Circuit breaker: after this many consecutive failures the AI module fails
# fast (502, no outbound call) for the cooldown period.
AI_BREAKER_FAILURES = int(os.environ.get('AI_BREAKER_FAILURES', '3'))
AI_BREAKER_COOLDOWN = int(os.environ.get('AI_BREAKER_COOLDOWN', '60'))


LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {
        'plain': {'format': '{levelname} {name} {message}', 'style': '{'},
    },
    'handlers': {
        'console': {'class': 'logging.StreamHandler', 'formatter': 'plain'},
    },
    'root': {'handlers': ['console'], 'level': 'INFO'},
}

# Security headers (defense in depth; TLS terminates at the proxy in prod).
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = 'same-origin'
X_FRAME_OPTIONS = 'DENY'
SESSION_COOKIE_SAMESITE = 'Lax'
CSRF_COOKIE_SAMESITE = 'Lax'
if not DEBUG:
    SECURE_SSL_REDIRECT = True
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
