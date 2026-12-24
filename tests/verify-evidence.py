"""Read-only release evidence gate. Run after the actual browser/test suites."""
from pathlib import Path
import hashlib
import json

root = Path(__file__).resolve().parents[1]
out = root / "test-results"
sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
app_sha = sha(root / "focusflow_v5_20.html")
backend_sha = sha(root / "backend/server.mjs")

workflows = {
    "browser": 45, "student": 25, "protection": 29, "experience": 20,
    "conflict": 9, "draft": 27, "ai": 17, "backend": 11,
    "ai-integration": 2, "engagement": 28, "readiness": 15, "foundation-ui": 12, "foundation-server": 7, "beta": 16, "beta-deployment": 3, "receipt": 6, "expansion": 15, "batch19": 14, "batch20": 6, "rc-chromium": 4, "hardening": 10, "experience-refresh": 8, "calendar-visibility": 6,
}
axe = {
    "accessibility": 132, "student-accessibility": 120,
    "protection-accessibility": 36, "experience-accessibility": 66,
    "conflict-accessibility": 12, "draft-accessibility": 18,
    "ai-accessibility": 24, "engagement-accessibility": 48, "readiness-accessibility": 48, "foundation-accessibility": 32, "beta-accessibility": 32,
    "experience-refresh-accessibility": 8,
}

def report(name):
    data = json.loads((out / (name + "-results.json")).read_text())
    assert data["artifactSha256"] == app_sha, f"Stale report: {name}"
    return data

for name, count in workflows.items():
    data = report(name)
    assert data["passed"] == count and data["failed"] == 0, name
    assert len(data["tests"]) == count and all(t["pass"] for t in data["tests"]), name
    if "backendSha256" in data:
        assert data["backendSha256"] == backend_sha, name

for name, count in axe.items():
    data = report(name)
    assert data["states"] == count and data["violations"] == 0, name

layouts = report("expansion")["layout"]
assert {(s["width"],s["theme"]) for s in layouts} == {(w,t) for w in (320,768,1440) for t in ("light","dark")}
assert len(layouts)==6 and all(not s["issues"] and not s["overflow"] for s in layouts)
new_views = report("batch19")["layouts"]
assert len(new_views) == 12 and all(s["focused"] and not s["issues"] and not s["overflow"] for s in new_views)
assert report("upgrade-from-18")["passed"] == 4
assert report("upgrade-from-19")["passed"] == 2
upgrade = report("upgrade-from-20")
assert upgrade["passed"] == 2 and upgrade["failed"] == 0
assert upgrade["baselineSha256"] == "78974a9099bbbab4b63b6ffa92b77b3617647ae18b625cbf53dab56409fab315"
assert report("upgrade-from-17")["passed"] == 1
upgrade21 = report("upgrade-from-21")
assert upgrade21["passed"] == 3 and upgrade21["failed"] == 0 and all(t["pass"] for t in upgrade21["tests"])
assert upgrade21["baselineSha256"] == "8b7c7628049fc250f5e62d299e1f8c56a064ef8c44d11798042ba539c84a1313"
upgrade22 = report("upgrade-from-22")
assert upgrade22["passed"] == 3 and upgrade22["failed"] == 0 and all(t["pass"] for t in upgrade22["tests"])
assert upgrade22["baselineSha256"] == "3da6a80be1dce15306d7c83c3acb23a00a1f1c22a96bf51f77d07579135d7d13"
upgrade23 = report("upgrade-from-23")
assert upgrade23["passed"] == 3 and upgrade23["failed"] == 0 and all(t["pass"] for t in upgrade23["tests"])
assert upgrade23["baselineSha256"] == "e481c9807134364b3ae5c031a622457beb4eb8bf1e8df701489aeca85fd197b3"
calendar_baseline = json.loads((out / "calendar-visibility-v516-results.json").read_text())
calendar = report("calendar-visibility")
assert calendar_baseline["artifactSha256"] == upgrade23["baselineSha256"]
assert [case["name"] for case in calendar_baseline["tests"]] == [case["name"] for case in calendar["tests"]]
assert [case["pass"] for case in calendar_baseline["tests"]] == [False, False, False, True, False, True]
assert calendar["axeStates"] == 4
prior_hardening = json.loads((out / "hardening-baseline-results.json").read_text())
assert prior_hardening["artifactSha256"] == upgrade21["baselineSha256"]
assert prior_hardening["failed"] == 10 and prior_hardening["passed"] == 0
assert [t["name"] for t in prior_hardening["tests"]] == [t["name"] for t in report("hardening")["tests"]]

contract = report("foundation-contract")
assert contract["passed"] == 21 and contract["failed"] == 0
assert contract["contractSha256"] == sha(root / "foundation/workspace-contract.mjs")
assert all(t["pass"] for t in contract["tests"])
deployment = report("deployment")
assert deployment["passed"] == 8 and deployment["failed"] == 0
assert all(t["pass"] for t in deployment["tests"])

navigation = report("navigation-audit")
assert navigation["keyboardStates"] == len(navigation["states"]) == 66
assert all(state["keyboardFocus"] and state["currentPage"] for state in navigation["states"])
static = report("security-static")
assert static["javascriptSyntax"] == "pass"
assert not static["dom"]["duplicateStaticIds"]
assert not static["dom"]["duplicateLiveIds"]
assert static["dom"]["unsafeBlankLinks"] == 0
assert static["dom"]["inlineEventAttributes"] == 0
assert static["scriptCspHash"] in static["standalonePolicy"]
launch_policy = report("launch-policy")
assert launch_policy["policyModified"] is False
assert launch_policy["cases"]["fixtureLoopback"]["status"] == launch_policy["cases"]["appLoopback"]["status"] == "passed"
assert launch_policy["cases"]["fixtureFile"]["status"] == launch_policy["cases"]["appFile"]["status"]
assert static["directFile"]["verified"] == (launch_policy["cases"]["appFile"]["status"] == "passed")
visual = report("visual-smoke")
assert len(visual["screenshots"]) == 24

# A blocked compatibility run is deliberately not converted to a pass.
compat = report("compatibility")
if not compat.get("launchVerified", True):
    assert compat["passed"] == 0 and compat["notRun"] == 9
    assert compat["failed"] == 0 and not compat["tests"]
    for path in compat.get("rawReports", []):
        raw = json.loads((out / path).read_text())
        assert raw["artifactSha256"] == app_sha and raw["passed"] == 0
        assert [case["name"] for case in raw["tests"]] == compat["blockedCases"]
        assert all(not case["pass"] and case["error"].startswith(("browserContext.newPage:", "browser.newContext:")) for case in raw["tests"])
else:
    assert compat["failed"] == 0, "Firefox workflows failed"
webkit = report("webkit-compatibility")
if not webkit.get("launchVerified", True):
    assert webkit["passed"] == 0 and webkit["notRun"] == 9
else:
    assert webkit["failed"] == 0, "WebKit workflows failed"

web_new = report("batch19-webkit")
assert web_new["passed"] == 14 and web_new["failed"] == 0 and len(web_new["tests"]) == 14
assert all(t["pass"] for t in web_new["tests"])
assert len(web_new["layouts"]) == 12 and all(r["focused"] and not r["overflow"] and not r["issues"] for r in web_new["layouts"])
web_b20 = report("batch20-webkit")
assert web_b20["passed"] == 6 and web_b20["failed"] == 0 and all(t["pass"] for t in web_b20["tests"])
web_rc = report("rc-webkit")
assert web_rc["passed"] == 4 and web_rc["failed"] == 0 and len(web_rc["tests"]) == 4
assert all(t["pass"] for t in web_rc["tests"])
web_refresh = report("experience-refresh-webkit")
assert web_refresh["passed"] == 8 and web_refresh["failed"] == 0 and len(web_refresh["tests"]) == 8
assert all(t["pass"] for t in web_refresh["tests"])
web_calendar = report("calendar-visibility-webkit")
assert web_calendar["passed"] == 6 and web_calendar["failed"] == 0 and web_calendar["axeStates"] == 4
assert [case["name"] for case in web_calendar["tests"]] == [case["name"] for case in calendar["tests"]]
production = json.loads((out / "production-manifest.json").read_text())
assert production["appSha256"] == app_sha and production["published"] is False and production["rewriteRules"] == 0
assert production["files"] == ["404.html", "_headers", "api/foundation", "index.html", "welcome.html"]
assert production["fileSha256"] == {name: sha(root/"production"/name) for name in production["files"]}
assert production["scriptCspHash"] == static["scriptCspHash"]
upgrade24 = report("upgrade-from-24")
assert upgrade24["baselineSha256"] == "336916691a2e982f7f49b86afdf281aabdd4aa9a5a12bf1b8551d521d425c5a6"
assert upgrade24["passed"] == len(upgrade24["tests"]) == 3 and upgrade24["failed"] == 0
assert all(t["pass"] for t in upgrade24["tests"])
for engine in ("chromium", "webkit"):
    launch = report("launch-experience-" + engine)
    assert launch["engine"] == engine and launch["landingSha256"] == sha(root / "production/welcome.html")
    assert len(launch["tests"]) == 2 and all(t["pass"] for t in launch["tests"])
    assert len(launch["scans"]) == 6
    assert {(row["width"], row["theme"]) for row in launch["scans"]} == {(w,t) for w in (320,768,1440) for t in ("light","dark")}
    assert all(not row["overflow"] and not row["violations"] for row in launch["scans"])
upgrade25 = report("upgrade-from-25")
assert upgrade25["baselineSha256"] == "4ce11883bd7e14ceec68d4ccd868b2e8b0bda98efac35fb71d617df5cfe4cace"
assert upgrade25["passed"] == len(upgrade25["tests"]) == 3 and upgrade25["failed"] == 0 and all(t["pass"] for t in upgrade25["tests"])
for engine in ("chromium", "webkit"):
    local = report("local-assistant-" + engine)
    assert local["engine"] == engine and len(local["tests"]) == 10 and all(t["pass"] for t in local["tests"])
    assert len(local["scans"]) == 6 and all(not r["issues"] and not r["overflow"] for r in local["scans"])
    assert {(r["width"],r["theme"]) for r in local["scans"]} == {(w,t) for w in (320,768,1440) for t in ("light","dark")}
master = report("master-checks")
assert master["backendSha256"] == backend_sha
assert len(master["tests"]) == 3 and all(t["pass"] for t in master["tests"])
assert master["tests"][-1]["elapsedMs"] >= 60000 and master["tests"][-1]["rounds"] > 1
performance = report("performance")
assert len(performance["runs"]) == 3 and all(run["idleCheckpointWrites"] == 0 for run in performance["runs"])
baseline = json.loads((out / "performance-baseline19-results.json").read_text())
assert baseline["artifactSha256"] == "96cb47ff96269238db90197e7fe59c234e8ce662acf236455a7e354fb9ce9fd7"
assert len(baseline["runs"]) == 3
assert sha(root / "production/index.html") == app_sha


print(json.dumps({"artifactSha256": app_sha,
                  "workflowsPassed": sum(workflows.values()), "localAssistantWorkflowsPerEngine": 10, "localAssistantAxeStatesPerEngine": 6, "masterIntegrationAndSoakChecks": 3, "additionalLaunchWorkflowsPerEngine": 2, "additionalLandingAxeStatesPerEngine": 6,
                  "referenceTestsPassed": contract["passed"], "axeStates": sum(axe.values())+len(layouts)+len(new_views)+calendar["axeStates"], "axeViolations": 0,
                  "deploymentChecksPassed": deployment["passed"],
                  "webkitExperienceRefreshPassed": web_refresh["passed"],
                  "webkitCalendarVisibilityPassed": web_calendar["passed"],
                  "calendarVisibilityPassed": calendar["passed"],
                  "calendarBaselineFailures": calendar_baseline["failed"],
                  "chromiumLocalPolicy": launch_policy["cases"]["appFile"]["status"],
                  "webkitLaunchVerified": webkit.get("launchVerified", True),
                  "compatibilityLaunchVerified": compat.get("launchVerified", True),
                  "chromiumDirectFileVerified": static["directFile"]["verified"],
                  "webkitDirectFileVerified": any(t["pass"] and "direct standalone file" in t["name"] for t in webkit["tests"]),
                  "webkitCompatibilityPassed": webkit["passed"], "webkitNewWorkflowsPassed": web_new["passed"],
                  "webkitEditorAxeStates": len(web_new["layouts"])+web_calendar["axeStates"],
                  "webkitAdditionalWorkflowsPassed": web_b20["passed"],
                  "keyboardNavigationStates": navigation["keyboardStates"],
                  "webkitReleaseCandidateWorkflowsPassed": web_rc["passed"],
                  "firefoxWorkflowsPassed": compat["passed"], "firefoxNotRun": compat.get("notRun", 0),
                  "upgradeRollbackChecks": sum(report("upgrade-from-"+n)["passed"] for n in ["17","18","19","20","21","22","23","24","25"])}, indent=2))
