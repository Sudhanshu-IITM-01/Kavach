import httpx
import pytest

from app.clients.gnani_client import TTS_MAX_CHARS, GnaniClient
from app.clients.prune_client import PruneClient, parse_json_reply
from app.core.errors import AppError, ErrorCode


def gnani(settings, handler) -> GnaniClient:
    return GnaniClient(settings, transport=httpx.MockTransport(handler))


def prune(settings, handler) -> PruneClient:
    return PruneClient(settings, transport=httpx.MockTransport(handler))


def _timeout(request):
    raise httpx.ReadTimeout("slow", request=request)


def test_stt_sends_wav_with_key_and_languages(settings):
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["key"] = request.headers["X-API-Key-ID"]
        seen["body"] = request.read()
        return httpx.Response(200, json={"success": True, "transcript": " Namaste ", "detected_language_code": "hi-IN"})

    result = gnani(settings, handler).transcribe_wav(b"RIFFwav")
    assert result.text == "Namaste" and result.language == "hi-IN"
    assert seen["key"] == settings.GNANI_API_KEY
    assert b'filename="chunk.wav"' in seen["body"] and settings.GNANI_STT_LANGUAGES.encode() in seen["body"]


@pytest.mark.parametrize("handler, code", [
    (lambda r: httpx.Response(500, json={"success": False}), ErrorCode.STT_PROVIDER_ERROR),
    (lambda r: httpx.Response(200, json={"success": False, "error": {"type": "x"}}), ErrorCode.STT_PROVIDER_ERROR),
    (lambda r: httpx.Response(200, content=b"<html>"), ErrorCode.STT_PROVIDER_ERROR),
    (_timeout, ErrorCode.PROVIDER_TIMEOUT),
])
def test_stt_errors(settings, handler, code):
    with pytest.raises(AppError) as err:
        gnani(settings, handler).transcribe_wav(b"x")
    assert err.value.code == code


def test_tts_returns_audio(settings):
    def handler(request):
        assert b'"language": "hi-IN"' in request.read().replace(b'":"', b'": "')
        return httpx.Response(200, content=b"RIFFaudio", headers={"content-type": "audio/wav"})

    assert gnani(settings, handler).synthesize("Saavdhan", "hi-IN") == b"RIFFaudio"


@pytest.mark.parametrize("text, handler, code", [
    ("hi", lambda r: httpx.Response(200, json={"ok": True}), ErrorCode.TTS_PROVIDER_ERROR),
    ("hi", lambda r: httpx.Response(400, json={"success": False}), ErrorCode.TTS_PROVIDER_ERROR),
    ("x" * (TTS_MAX_CHARS + 1), lambda r: httpx.Response(200), ErrorCode.TTS_PROVIDER_ERROR),
    ("hi", _timeout, ErrorCode.PROVIDER_TIMEOUT),
])
def test_tts_errors(settings, text, handler, code):
    with pytest.raises(AppError) as err:
        gnani(settings, handler).synthesize(text, "hi-IN")
    assert err.value.code == code


GEMINI = {"candidates": [{"content": {"parts": [{"text": '```json\n{"a": 1}\n```'}]}}]}
OPENAI = {"choices": [{"message": {"content": '{"a": 1}'}}]}


@pytest.mark.parametrize("body", [GEMINI, OPENAI])
def test_prune_parses_both_shapes(settings, body):
    def handler(request):
        assert request.headers["Authorization"] == f"Bearer {settings.PRUNE_API_KEY}"
        assert request.headers["X-Prune-Cache"] == "off"
        return httpx.Response(200, json=body)

    assert prune(settings, handler).complete_json("s", "u", "explain") == {"a": 1}


@pytest.mark.parametrize("handler, code", [
    (lambda r: httpx.Response(200, json={"choices": [{"message": {"content": "not json"}}]}),
     ErrorCode.LLM_PROVIDER_ERROR),
    (lambda r: httpx.Response(200, json={"choices": [{"message": {"content": "[1, 2]"}}]}),
     ErrorCode.LLM_PROVIDER_ERROR),
    (lambda r: httpx.Response(200, json={"unexpected": True}), ErrorCode.LLM_PROVIDER_ERROR),
    (lambda r: httpx.Response(429, json={}), ErrorCode.LLM_PROVIDER_ERROR),
    (_timeout, ErrorCode.PROVIDER_TIMEOUT),
])
def test_prune_errors(settings, handler, code):
    with pytest.raises(AppError) as err:
        prune(settings, handler).complete_json("s", "u", "explain")
    assert err.value.code == code


def test_prune_accepts_the_configured_model(settings):
    headers = {"x-prune-served-model": settings.PRUNE_MODEL}
    client = prune(settings, lambda r: httpx.Response(200, json=OPENAI, headers=headers))
    assert client.complete_json("s", "u", "explain") == {"a": 1}


def test_prune_refuses_a_substituted_model(settings):
    headers = {"x-prune-served-model": "some-other-model"}
    with pytest.raises(AppError) as err:
        prune(settings, lambda r: httpx.Response(200, json=OPENAI, headers=headers)).complete_json("s", "u", "explain")
    assert err.value.code == ErrorCode.LLM_PROVIDER_ERROR and "served some-other-model" in err.value.detail


def test_parse_json_reply_fence_without_language():
    assert parse_json_reply('```\n{"k": "v"}\n```') == {"k": "v"}
