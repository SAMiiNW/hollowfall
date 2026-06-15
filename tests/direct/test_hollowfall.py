import json
import os

CONTRACT = os.path.join(
    os.path.dirname(__file__), "..", "..", "contracts", "contract.py"
)


def _mock_ruling(direct_vm, ruling, peril, damage, narration="The dark answers."):
    direct_vm.mock_llm(
        r".*HOLLOW WARDEN.*",
        json.dumps({"ruling": ruling, "peril": peril, "damage": damage, "narration": narration}),
    )


def test_deploy_and_start(direct_vm, direct_deploy, direct_alice):
    c = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    c.start_run("run-alpha")
    run = c.get_run("run-alpha")
    assert run["status"] == "ALIVE"
    assert run["health"] == 100
    assert run["depth"] == 1
    assert len(run["seed"]) == 6
    stats = c.get_stats()
    assert stats["runs"] == 1


def test_wound_reduces_health(direct_vm, direct_deploy, direct_alice):
    c = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    c.start_run("run-w")
    _mock_ruling(direct_vm, "WOUND", 60, 30)
    c.take_action("run-w", "I swing my torch at the lurking shadow")
    run = c.get_run("run-w")
    assert run["health"] == 70
    assert run["fate"] == "WOUND"
    assert run["status"] == "ALIVE"


def test_descend_advances_depth(direct_vm, direct_deploy, direct_alice):
    c = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    c.start_run("run-d")
    _mock_ruling(direct_vm, "DESCEND", 20, 0)
    c.take_action("run-d", "I climb down the broken stair into the dark")
    run = c.get_run("run-d")
    assert run["depth"] == 2
    assert run["rooms_cleared"] == 1


def test_perish_can_kill(direct_vm, direct_deploy, direct_alice):
    c = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    c.start_run("run-p")
    _mock_ruling(direct_vm, "PERISH", 95, 100)
    c.take_action("run-p", "I drink the unmarked vial in one gulp")
    run = c.get_run("run-p")
    assert run["health"] == 0
    assert run["status"] == "DEAD"
    stats = c.get_stats()
    assert stats["deaths"] == 1


def test_cannot_act_after_death(direct_vm, direct_deploy, direct_alice):
    c = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    c.start_run("run-x")
    _mock_ruling(direct_vm, "PERISH", 95, 100)
    c.take_action("run-x", "leap into the pit")
    with direct_vm.expect_revert():
        c.take_action("run-x", "get back up")


def test_guard_rejects_empty_action(direct_vm, direct_deploy, direct_alice):
    c = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    c.start_run("run-g")
    with direct_vm.expect_revert():
        c.take_action("run-g", "   ")


def test_survive_minimal_damage(direct_vm, direct_deploy, direct_alice):
    c = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    c.start_run("run-s")
    _mock_ruling(direct_vm, "SURVIVE", 10, 80)  # AI says 80 dmg but SURVIVE clamps to <=5
    c.take_action("run-s", "I rest quietly by the wall")
    run = c.get_run("run-s")
    assert run["health"] >= 95
