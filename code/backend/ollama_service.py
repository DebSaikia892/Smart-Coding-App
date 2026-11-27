import re
import ollama


class OllamaService:
    """AI service backed by a locally running Ollama model."""

    def __init__(self, model="qwen3.5:4b"):
        self.model = model

    def generate_text(self, prompt, system_prompt=None):
        """Send a prompt to the local model and return its text response."""
        messages = []

        if system_prompt:
            messages.append({
                "role": "system",
                "content": system_prompt
            })

        messages.append({
            "role": "user",
            "content": prompt
        })

        response = ollama.chat(
            model=self.model,
            messages=messages,
            think=False
        )

        content = response.message.content
        if not content:
            raise RuntimeError("Ollama returned an empty response")

        return content.strip()

    
            
    @staticmethod
    def _extract_code(text):
        """Extract the first fenced code block, if the model returns one."""
        match = re.search(
            r"```(?:[\w+#.-]+)?\s*\n?(.*?)```",
            text,
            re.DOTALL
        )
        return match.group(1).strip() if match else text.strip()

    def generate_code_response(self, text_query, user_context=None):
        """Generate code and explanations based on voice input."""
        user_context = user_context or {}
        prompt = f"""
        User request:
        {text_query}

        User context:
        - Preferred language: {user_context.get('preferred_language', 'Python')}
        - Skill level: {user_context.get('skill_level', 'intermediate')}
        - Current project: {user_context.get('current_project', 'Not specified')}

        Provide:
        1. A code implementation where appropriate.
        2. A brief explanation.
        3. Potential improvements.
        """
        return self.generate_text(
            prompt,
            "You are an AI pair programmer. Give accurate, practical answers. "
            "Do not reveal private reasoning."
        )

    def get_code_improvements(self, code, language):
        prompt = f"""
        Review this {language} code:

        ```{language}
        {code}
        ```

        Identify potential bugs, performance problems, readability issues, and
        language-specific best-practice improvements. Explain actionable suggestions.
        Do not rewrite the entire program unless necessary.
        """
        return self.generate_text(
            prompt,
            "You are an experienced software engineer performing a code review."
        )

    def explain_code(self, code, language):
        prompt = f"""
        Explain this {language} code:

        ```{language}
        {code}
        ```

        Cover:
        1. What the code does.
        2. How the important parts work.
        3. Important programming concepts or patterns.
        """
        return self.generate_text(
            prompt,
            "You are a patient programming tutor. Explain clearly and accurately."
        )

    def improve_code(self, code, language):
        prompt = f"""
        Improve the following {language} code:

        ```{language}
        {code}
        ```

        Return your answer in exactly this format:

        ```{language}
        [complete improved code]
        ```

        Then write a heading called "Changes made" followed by a concise explanation
        of the important changes. Do not omit required parts of the original program.
        """
        text = self.generate_text(
            prompt,
            "You are an expert programmer. Preserve the original program's "
            "intended behaviour while improving correctness, readability, and "
            "maintainability. Do not reveal private reasoning."
        )

        match = re.search(
            r"```(?:[\w+#.-]+)?\s*\n?(.*?)```",
            text,
            re.DOTALL
        )

        if match:
            improved_code = match.group(1).strip()
            explanation = (text[:match.start()] + text[match.end():]).strip()
            return improved_code, explanation

        # If the model fails to use a code fence, preserve its response rather
        # than silently returning the original code as if it were improved.
        return text.strip(), "The model did not separate the code from its explanation."

    def format_code(self, code, language):
        prompt = f"""
        Format the following {language} code using conventional style:

        ```{language}
        {code}
        ```

        Return only the complete formatted code. Do not add an introduction,
        explanation, or Markdown code fences.
        """
        text = self.generate_text(
            prompt,
            "You are a code formatter. Output only valid formatted source code."
        )
        return self._extract_code(text)

    def generate_test_cases(self, code, language):
        prompt = f"""
        Generate useful test cases for this {language} code:

        ```{language}
        {code}
        ```

        Include normal cases, boundary cases, edge cases, and relevant error cases.
        Use an appropriate testing framework where one is standard for the language.
        Return runnable test code and briefly identify what each group tests.
        """
        return self.generate_text(
            prompt,
            "You are a software test engineer. Prefer executable, realistic tests."
        )

    def debug_code(self, code, error_message, language):
        prompt = f"""
        Debug this {language} code.

        Error or traceback:
        {error_message}

        Code:
        ```{language}
        {code}
        ```

        Provide:
        1. The likely cause of the error.
        2. A corrected version of the relevant code.
        3. A short explanation of the fix.
        """
        return self.generate_text(
            prompt,
            "You are an experienced debugging assistant. Do not invent "
            "runtime results; distinguish confirmed causes from hypotheses."
        )

    def generate_documentation(self, code, language):
        prompt = f"""
        Generate documentation for this {language} code:

        ```{language}
        {code}
        ```

        Include an overview, function and class descriptions, parameters, return
        values, important side effects, and a usage example where appropriate.
        Only describe behaviour supported by the code.
        """
        return self.generate_text(
            prompt,
            "You are a technical writer documenting software accurately."
        )
    def answer_general_question(self, question, language):
        prompt = f"""
        User message:
        {question}
        Respond naturally and helpfully.
        Answer according to the user's intent.
        If the user is greeting you, greet them back.
        If the user asks a question, answer it clearly.
        If the user wants an explanation, explain it simply.
        If the user asks a coding question, the selected language is {language}, 
        answer the coding question with to the point solution.
        """
        return self.generate_text(
            prompt,
            "You are a helpful AI assistant. "
            "You can discuss general topics, answer questions, "
            "explain concepts, provide code and have natural conversations. "
            "Be friendly, clear, and accurate."
        )
    
    def answer_coding_question(self, question, language):
        prompt = f"""
        Answer this programming question. The user's selected language is {language}.

        Question:
        {question}

        Give a clear explanation, a relevant code example where useful, and
        important best practices. If the question is not specific to {language},
        answer it generally rather than forcing an irrelevant language-specific answer.
        """
        return self.generate_text(
            prompt,
            "You are an experienced programming assistant. Be clear, concise, "
            "and technically accurate. Do not include private reasoning."
        )

    def suggest_code_completion(self, partial_code, language):
        prompt = f"""
        Complete this partial {language} code:

        ```{language}
        {partial_code}
        ```

        Return only the code needed to complete it. Avoid explanations and Markdown
        code fences. Preserve the existing style and names.
        """
        text = self.generate_text(
            prompt,
            "You are an inline code completion engine. Output code only."
        )
        return self._extract_code(text)
