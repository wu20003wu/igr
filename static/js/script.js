/* IGR index page wiring — admin clear, graph bootstrap, navigation chrome. */
(function () {
  var data = window.IGR_DATA || {};
  var clearMessageUrl = data.clearMessageUrl || "";

  var graphApi = window.IGR.createGraph({
    container: document.getElementById("cy"),
    nodes: data.nodes || [],
    edges: data.edges || [],
    routingRules: data.routingRules || {},
    reverseRoutingRules: data.reverseRoutingRules || {},
    messageInput: document.getElementById("message"),
    recenterBtn: document.getElementById("recenterBtn"),
    validateRule: window.IGR.validateRule,
  });

  function clearInput() {
    fetch(clearMessageUrl, {
      method: "POST",
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    })
      .then(function (response) {
        if (response.ok) {
          document.getElementById("message").value = "";
          if (graphApi && typeof graphApi.clearRoutingFilter === "function") {
            graphApi.clearRoutingFilter();
          }
        } else {
          alert("Clear requires admin login.");
        }
      })
      .catch(function () {
        alert("Clear failed.");
      });
  }

  var clearButton = document.getElementById("clearButton");
  if (clearButton) {
    clearButton.addEventListener("click", clearInput);
  }

  function runCheckRouting() {
    if (graphApi && typeof graphApi.checkRouting === "function") {
      graphApi.checkRouting();
    }
  }

  var checkRoutingButton = document.getElementById("checkRoutingButton");
  if (checkRoutingButton) {
    checkRoutingButton.addEventListener("click", runCheckRouting);
  }

  document.getElementById("messageForm").addEventListener("submit", function (e) {
    e.preventDefault();
    runCheckRouting();
  });

  document.getElementById("scrollToGraphBtn").addEventListener("click", function () {
    document.getElementById("cy").scrollIntoView({ behavior: "smooth" });
  });

  document.getElementById("scrollToMessageBtn").addEventListener("click", function () {
    document.getElementById("rulesTable").scrollIntoView({ behavior: "smooth" });
  });

  document.getElementById("scrollToBottomBtn").addEventListener("click", function () {
    window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
  });
})();
