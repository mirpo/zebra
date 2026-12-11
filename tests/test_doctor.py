"""make doctor: the tools the app needs are installed, llama-server new enough."""

import subprocess
from pathlib import Path

import pytest

SCRIPT = Path(__file__).parent.parent / "scripts" / "check.sh"
NODE = (Path(__file__).parent.parent / "frontend" / ".nvmrc").read_text().strip()


def tool(folder: Path, name: str, body: str) -> None:
    """Put a fake tool on the test PATH."""
    path = folder / name
    path.write_text(f"#!/bin/sh\n{body}\n")
    path.chmod(0o755)


def llama_server(folder: Path, version: str) -> None:
    """Put a fake llama-server on the test PATH that prints its version to stderr, as the real one does."""
    tool(folder, "llama-server", f"echo 'version: {version} (build 1, commit abc)' >&2")


@pytest.fixture
def bin_dir(tmp_path: Path) -> Path:
    """Return a bin folder where every tool passes."""
    tool(tmp_path, "uv", "echo 'uv 0.12.8'")
    tool(tmp_path, "pnpm", "echo '12.26.0'")
    tool(tmp_path, "node", f"echo 'v{NODE}'")
    llama_server(tmp_path, "1.1.1")
    return tmp_path


def doctor(bin_dir: Path) -> subprocess.CompletedProcess[str]:
    """Run the check with only the fake tools and the system folders on PATH."""
    env = {"PATH": f"{bin_dir}:/usr/bin:/bin"}
    return subprocess.run([str(SCRIPT)], env=env, capture_output=True, text=True, check=False)  # noqa: S603


@pytest.mark.parametrize(
    ("name", "fix"),
    [
        ("llama-server", "brew install llama.cpp"),
        ("uv", "brew install uv"),
        ("pnpm", "brew install pnpm"),
        ("node", "brew install node"),
    ],
)
def test_missing_tool_fails_with_the_install_command(bin_dir: Path, name: str, fix: str) -> None:
    (bin_dir / name).unlink()
    result = doctor(bin_dir)
    assert result.returncode == 1
    assert fix in result.stdout


@pytest.mark.parametrize(
    ("version", "code"), [("1.0.9", 1), ("1.1.0", 1), ("1.1.1", 0), ("1.10.0", 0), ("2.0.0", 0), ("5332", 1)]
)
def test_llama_server_must_be_at_least_1_1_1(bin_dir: Path, version: str, code: int) -> None:
    llama_server(bin_dir, version)
    result = doctor(bin_dir)
    assert result.returncode == code, result.stdout
    assert ("brew upgrade llama.cpp" in result.stdout) == bool(code)


def test_node_older_than_nvmrc_fails(bin_dir: Path) -> None:
    tool(bin_dir, "node", "echo 'v20.0.0'")
    result = doctor(bin_dir)
    assert result.returncode == 1
    assert f"needs {NODE} or newer" in result.stdout


def test_a_pnpm_that_fails_to_run_fails(bin_dir: Path) -> None:
    tool(bin_dir, "pnpm", "exit 1")
    result = doctor(bin_dir)
    assert result.returncode == 1
    assert "brew install pnpm" in result.stdout
