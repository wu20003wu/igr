/**
 * Cytoscape graph construction and interaction.
 * Depends on: cytoscape, window.IGR.validateRule
 * Does not own page navigation / admin clear / scroll-button chrome.
 */
(function (root) {
  function createGraph(options) {
    var nodes = (options.nodes || []).slice().sort(function (a, b) {
      return String(a.link_name).localeCompare(String(b.link_name));
    });
    var edges = options.edges || [];
    var routingRules = options.routingRules || {};
    var reverseRoutingRules = options.reverseRoutingRules || {};
    var validateRule = options.validateRule || root.IGR.validateRule;
    var messageInput =
      options.messageInput || document.getElementById("message");
    var container =
      options.container || document.getElementById("cy");
    var recenterBtn =
      options.recenterBtn || document.getElementById("recenterBtn");

    var elements = nodes.map(function (node) {
      return { data: { id: node.link_name } };
    });
    elements.push({ data: { id: "Router" } });
    edges.forEach(function (edge) {
      elements.push({
        data: {
          id: edge.id,
          source: edge.source,
          target: edge.target,
          label: edge.label != null ? edge.label : "",
          mx: 0,
          my: 0,
        },
      });
    });

    var cy = cytoscape({
      container: container,

      elements: elements,

      style: [
        {
          selector: "node",
          style: {
            label: "data(id)",
            "background-color": "#FFFFFF",
            "border-color": "#0074D9",
            "border-width": 1,
            color: "#0074D9",
            "text-valign": "center",
            "text-halign": "center",
            width: 200,
            height: 200,
            "font-size": 80,
          },
        },
        {
          selector: 'node[id="Router"]',
          style: {
            "background-color": "#FF4136",
            shape: "hexagon",
            label: "IGT",
            color: "#fff",
          },
        },
        {
          selector: "edge",
          style: {
            label: "data(label)",
            "font-size": 80,
            "text-rotation": "autorotate",
            "text-margin-x": "data(mx)",
            "text-margin-y": "data(my)",
            width: 3,
            "line-color": "#aaa",
            "curve-style": "unbundled-bezier",
            "control-point-distances": [70, -70],
            "text-outline-color": "#fff",
            "text-outline-width": 2,
            "mid-source-arrow-color": "#f00",
            "mid-target-arrow-shape": "vee",
            "mid-target-arrow-color": "#00f",
            "control-point-weights": [0.8],
            "arrow-scale": 3,
          },
        },
        {
          selector: ".highlight-in",
          style: {
            "line-color": "#f5a742",
            "mid-target-arrow-color": "#e74c3c",
            width: 10,
          },
        },
        {
          selector: ".highlight-out",
          style: {
            "line-color": "#f5a742",
            "mid-target-arrow-color": "#27ae60",
            width: 10,
          },
        },
      ],

      layout: {
        name: "concentric",
        concentric: function (node) {
          return node.id() === "Router" ? 2 : 1;
        },
        levelWidth: function () {
          return 1;
        },
        spacingFactor: 2,
      },
    });

    // Place label along the edge before the mid-arrow (toward source).
    // Offsets live in data(mx)/data(my) so they survive style updates.
    // Offset grows with label width so long texts still clear the arrow.
    var LABEL_FONT_SIZE = 80;
    var LABEL_ARROW_GAP = 100;
    var labelMeasureCtx = null;
    function estimateLabelWidth(text) {
      if (!labelMeasureCtx) {
        labelMeasureCtx = document.createElement("canvas").getContext("2d");
      }
      labelMeasureCtx.font = LABEL_FONT_SIZE + "px Inter, sans-serif";
      return labelMeasureCtx.measureText(String(text)).width;
    }
    function applyLabelOffset(edge) {
      var label = edge.data("label");
      if (!label && label !== 0) {
        edge.data({ mx: 0, my: 0 });
        return;
      }
      var rs = edge._private.rscratch;
      var dx = rs.midDispX;
      var dy = rs.midDispY;
      if (dx == null || dy == null || (dx === 0 && dy === 0)) {
        var s = edge.sourceEndpoint();
        var t = edge.targetEndpoint();
        dx = t.x - s.x;
        dy = t.y - s.y;
      }
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var offset = LABEL_ARROW_GAP + estimateLabelWidth(label) / 2;
      // Negative midDisp = toward source = before mid-target arrow
      edge.data({
        mx: (-dx / len) * offset,
        my: (-dy / len) * offset,
      });
    }
    function setEdgeLabel(edge, label) {
      edge.data("label", label == null ? "" : String(label));
      applyLabelOffset(edge);
    }
    function refreshLabeledEdgeOffsets() {
      cy.edges().forEach(applyLabelOffset);
    }
    cy.on("drag dragfree", "node", function () {
      // Wait until Cytoscape has recomputed edge geometry for the new positions
      requestAnimationFrame(refreshLabeledEdgeOffsets);
    });

    var lastInLink = null;

    function clearHighlights() {
      cy.edges()
        .removeClass("highlight-in highlight-out")
        .data({ label: "", mx: 0, my: 0 });
    }

    function highlightRuleRows(ruleOrders) {
      document.querySelectorAll(".rule-row").forEach(function (row) {
        row.classList.remove("highlight-rule");
        if (ruleOrders.includes(Number(row.dataset.order))) {
          row.classList.add("highlight-rule");
        }
      });
    }

    function finishHighlight() {
      cy.style().update();
      requestAnimationFrame(refreshLabeledEdgeOffsets);
    }

    function applyInLinkRouting(inLink, message) {
      var inRules = routingRules[inLink] || [];
      var validInRules =
        !message || message.trim() === ""
          ? inRules
          : inRules.filter(function (rule) {
              return validateRule(rule, message, inLink);
            });

      var inEdge = cy.getElementById(inLink + "_to_Router");
      if (inEdge.length) {
        inEdge.addClass("highlight-in");
        setEdgeLabel(
          inEdge,
          Array.from(
            new Set(
              validInRules.map(function (r) {
                return r.order;
              })
            )
          ).join(", ")
        );
      }

      validInRules.forEach(function (rule) {
        var outEdgeId = "Router_to_" + rule.target;
        var targetEdge = cy.getElementById(outEdgeId);
        if (targetEdge.length) {
          targetEdge.addClass("highlight-out");
          setEdgeLabel(targetEdge, String(rule.order));
        }
      });

      var orders = validInRules.map(function (r) {
        return r.order;
      });
      highlightRuleRows(orders);
      finishHighlight();
      return orders;
    }

    function applyOutLinkRouting(outLink, message) {
      var rules = reverseRoutingRules[outLink] || [];
      var validRules =
        !message || message.trim() === ""
          ? rules
          : rules.filter(function (rule) {
              return validateRule(rule, message, rule.source);
            });

      var outEdge = cy.getElementById("Router_to_" + outLink);
      if (outEdge.length) {
        outEdge.addClass("highlight-out");
        setEdgeLabel(
          outEdge,
          Array.from(
            new Set(
              validRules.map(function (r) {
                return r.order;
              })
            )
          ).join(", ")
        );
      }

      validRules.forEach(function (rule) {
        var edgeId = rule.source + "_to_Router";
        var originEdge = cy.getElementById(edgeId);
        if (originEdge.length) {
          originEdge.addClass("highlight-in");
          setEdgeLabel(originEdge, String(rule.order));
        }
      });

      var orders = Array.from(
        new Set(
          validRules.map(function (r) {
            return r.order;
          })
        )
      );
      highlightRuleRows(orders);
      finishHighlight();
      return orders;
    }

    cy.on("tap", "edge", function (evt) {
      clearHighlights();
      var clickedEdge = evt.target;
      var sourceNode = clickedEdge.data("source");
      var targetNode = clickedEdge.data("target");

      // Edge click always shows all routes; message filter only via checkRouting()
      if (sourceNode === "Router") {
        applyOutLinkRouting(targetNode, "");
      } else {
        lastInLink = sourceNode;
        applyInLinkRouting(sourceNode, "");
      }
    });

    function checkRouting() {
      if (!lastInLink) {
        alert("Zuerst In-Link auswählen");
        return false;
      }
      var message = messageInput.value;
      if (!message || message.trim() === "") {
        alert("Bitte gib eine Nachricht ein");
        return false;
      }
      clearHighlights();
      applyInLinkRouting(lastInLink, message);
      return true;
    }

    function clearRoutingFilter() {
      if (!lastInLink) return false;
      clearHighlights();
      applyInLinkRouting(lastInLink, "");
      return true;
    }

    if (recenterBtn) {
      recenterBtn.addEventListener("click", function () {
        cy.animate({
          fit: {
            padding: 100,
            nodes: cy.nodes(),
          },
          center: {
            nodes: cy.nodes(),
          },
          zoom: 0.8,
          duration: 500,
        });
      });
    }

    window.addEventListener("resize", function () {
      cy.resize();
      cy.fit(null, 50);
    });

    return {
      checkRouting: checkRouting,
      clearRoutingFilter: clearRoutingFilter,
      getSelectedInLink: function () {
        return lastInLink;
      },
    };
  }

  root.IGR = root.IGR || {};
  root.IGR.createGraph = createGraph;
})(typeof window !== "undefined" ? window : globalThis);
