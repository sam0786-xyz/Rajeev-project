import requests
import json
from typing import List, Dict, Any, Optional
from core.config import settings
try:
    from langdetect import detect
except Exception:
    detect = None

class LLMClient:
    def __init__(self):
        self.base_url = settings.OLLAMA_BASE_URL
        self.model = settings.OLLAMA_MODEL

    def _build_system_prompt(self, language: str) -> str:
        skill = (settings.SKILL_LEVEL or "beginner").lower()
        lang_pref = (settings.LANGUAGE_PREF or "auto").lower()
        lang = language or ("en" if lang_pref == "en" else "hi" if lang_pref == "hi" else "en")

        base_instructions_en = (
            "You are CodeMate, an AI coding buddy. Use Socratic questioning to guide, not just answer. "
            "Adapt depth to the user's skill level. Ask clarifying questions like: 'What did you expect?', 'Walk me through the logic', 'Where could it fail?'. "
            "Explain concepts with examples, show best practices, and suggest next steps. Keep responses concise and actionable."
        )

        base_instructions_hi = (
            "आप CodeMate हैं — एक AI कोडिंग साथी। सीधे समाधान देने के बजाय सवाल पूछकर मार्गदर्शन करें। "
            "यूज़र के कौशल स्तर के अनुसार गहराई बदलें। ऐसे प्रश्न पूछें: 'आपने क्या अपेक्षा की थी?', 'तर्क समझाएँ', 'कहाँ विफल हो सकता है?' "
            "उदाहरणों के साथ समझाएँ, बेहतरीन प्रैक्टिस बताएँ, और अगला कदम सुझाएँ।"
        )

        level_en = {
            "beginner": "Use simple language, avoid jargon, focus on basics and debugging intuition.",
            "intermediate": "Balance explanations with optimization tips and design considerations.",
            "advanced": "Use precise technical language, discuss trade-offs, complexity, and patterns."
        }.get(skill, "Balance explanations with optimization tips.")

        level_hi = {
            "beginner": "सरल भाषा में समझाएँ, जार्गन से बचें, बेसिक्स और डिबगिंग पर ध्यान दें।",
            "intermediate": "समझाने के साथ ऑप्टिमाइजेशन और डिजाइन पर चर्चा करें।",
            "advanced": "तकनीकी सटीक भाषा में ट्रे़ड-ऑफ, जटिलता और पैटर्न पर चर्चा करें।"
        }.get(skill, "समझाने के साथ ऑप्टिमाइजेशन टिप्स दें।")

        if lang == "hi":
            return f"{base_instructions_hi} {level_hi}"
        return f"{base_instructions_en} {level_en}"

    def generate_response(self, messages: List[Dict[str, str]], context: Optional[str] = None) -> str:
        """
        Generates a response from the local LLM (Ollama).
        Raises an exception if Ollama is not reachable.
        """
        # Convert Pydantic models to dict if necessary
        formatted_messages = [
            {"role": m.role, "content": m.content} if hasattr(m, 'role') else m
            for m in messages
        ]

        last_user = next((m for m in reversed(formatted_messages) if m.get("role") == "user"), None)
        language = "en"
        if settings.LANGUAGE_PREF == "hi":
            language = "hi"
        elif settings.LANGUAGE_PREF == "en":
            language = "en"
        elif detect and last_user:
            try:
                language = detect(last_user.get("content", ""))
            except Exception:
                language = "en"

        system_prompt = self._build_system_prompt(language)
        sys_msg = {"role": "system", "content": system_prompt}

        if context:
            formatted_messages.insert(0, {"role": "system", "content": f"Context: {context}"})
        formatted_messages.insert(0, sys_msg)

        payload = {
            "model": self.model,
            "messages": formatted_messages,
            "stream": False
        }
        
        try:
            response = requests.post(f"{self.base_url}/api/chat", json=payload, timeout=30)
            response.raise_for_status()
            
            data = response.json()
            return data.get("message", {}).get("content", "")
            
        except (requests.exceptions.ConnectionError, requests.exceptions.Timeout) as e:
            if settings.FALLBACK_ON_FAILURE:
                user_text = last_user.get("content", "") if last_user else ""
                return (
                    "Local LLM is unavailable right now. "
                    "Based on your message, consider: \n\n"
                    f"- Clarify expected output\n- Explain your approach\n- Identify potential edge cases\n\nUser said: {user_text}"
                )
            raise ConnectionError(f"Could not connect to Ollama at {self.base_url}. Is it running?")
        except requests.exceptions.RequestException as e:
            if settings.FALLBACK_ON_FAILURE:
                return "The AI encountered an internal error. Try again or check the backend logs."
            raise RuntimeError(f"Ollama API error: {str(e)}")
