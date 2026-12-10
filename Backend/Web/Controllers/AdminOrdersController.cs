using Backend.Model;
using Backend.Services.Common;
using Backend.Services.DTOs;
using Backend.Services.Orders;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Web.Controllers;

[ApiController]
[Route("api/admin/orders")]
[Authorize(Roles = "Admin")]
public class AdminOrdersController(IOrderService orders) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<OrderDto>>> GetAll([FromQuery] string? status)
    {
        OrderStatus? filter = null;
        if (!string.IsNullOrWhiteSpace(status))
        {
            if (!OrderService.TryParseStatus(status, out var parsed))
                return this.ToProblem(Result<OrderDto>.Invalid($"Unknown order status \"{status}\"."));
            filter = parsed;
        }

        return Ok(await orders.GetAllAsync(filter));
    }

    [HttpPut("{id:int}/status")]
    public async Task<ActionResult<OrderDto>> UpdateStatus(int id, UpdateOrderStatusRequest request)
    {
        if (!OrderService.TryParseStatus(request.Status, out var status))
            return this.ToProblem(Result<OrderDto>.Invalid($"Unknown order status \"{request.Status}\"."));

        var result = await orders.UpdateStatusAsync(id, status);
        return result.IsSuccess ? Ok(result.Value) : this.ToProblem(result);
    }
}