"""manage.py check_contracts [--contracts DIR]: every example of contracts/ against contracts/openapi.json (NF-API-04 R2).

Exits non-zero (CommandError) when an example disagrees with the schema.
"""
import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from booking.contract_check import ContractMismatch, check_example, load_schema

DEFAULT_DIR = Path(__file__).resolve().parents[4] / "contracts"


class Command(BaseCommand):
    help = "Validate every request and response example in contracts/ against openapi.json."

    def add_arguments(self, parser):
        parser.add_argument("--contracts", default=str(DEFAULT_DIR), help="folder with openapi.json and the examples")

    def handle(self, *args, **options):
        folder = Path(options["contracts"])
        schema = load_schema(folder / "openapi.json")
        checked, skipped, problems = 0, 0, []
        for request_file in sorted(folder.glob("*.request.json")):
            response_file = request_file.with_name(request_file.name.replace(".request.", ".response."))
            try:
                request = json.loads(request_file.read_text(encoding="utf-8"))
                response = json.loads(response_file.read_text(encoding="utf-8"))
                if check_example(schema, request, response) is None:
                    skipped += 1
                else:
                    checked += 1
            except (OSError, ValueError, KeyError, ContractMismatch) as error:
                problems.append(f"{request_file.name}: {error}")
        if problems:
            raise CommandError("Examples that disagree with the schema:\n" + "\n".join(problems))
        self.stdout.write(f"check_contracts: {checked} examples match the schema, {skipped} belong to endpoints of later Parts.")
