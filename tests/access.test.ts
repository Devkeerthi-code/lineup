import { describe, expect, it } from "vitest";
import { can, roleFor, visibleEventsWhere, type EventAction } from "@/lib/access";

const teamEvent = {
  ownerId: "owner",
  team: { members: [{ userId: "owner" }, { userId: "mate" }] },
};
const soloEvent = { ownerId: "owner", team: null };

const ALL_ACTIONS: EventAction[] = [
  "view",
  "updateStatus",
  "manageTasks",
  "completeDeadline",
  "editDetails",
  "delete",
  "manageTeam",
  "leaveTeam",
];

describe("team access", () => {
  it("a non-member can never see or touch a team's event", () => {
    const role = roleFor("stranger", teamEvent);
    expect(role).toBeNull();
    for (const action of ALL_ACTIONS) expect(can(role, action)).toBe(false);
  });

  it("a non-owner can't see a solo event", () => {
    expect(roleFor("mate", soloEvent)).toBeNull();
  });

  it("members can view and collaborate but not edit details, delete, or manage the team", () => {
    const role = roleFor("mate", teamEvent);
    expect(role).toBe("member");
    expect(can(role, "view")).toBe(true);
    expect(can(role, "updateStatus")).toBe(true);
    expect(can(role, "manageTasks")).toBe(true);
    expect(can(role, "editDetails")).toBe(false);
    expect(can(role, "delete")).toBe(false);
    expect(can(role, "manageTeam")).toBe(false);
  });

  it("the owner can do everything except leave their own team", () => {
    const role = roleFor("owner", teamEvent);
    expect(role).toBe("owner");
    expect(can(role, "delete")).toBe(true);
    expect(can(role, "manageTeam")).toBe(true);
    expect(can(role, "leaveTeam")).toBe(false);
  });

  it("the query filter only matches owned events or events whose team includes the user", () => {
    expect(visibleEventsWhere("u1")).toEqual({
      OR: [{ ownerId: "u1" }, { team: { members: { some: { userId: "u1" } } } }],
    });
  });
});
